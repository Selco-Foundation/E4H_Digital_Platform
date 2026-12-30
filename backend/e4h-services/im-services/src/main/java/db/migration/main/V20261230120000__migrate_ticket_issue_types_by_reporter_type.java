package db.migration.main;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.apache.hc.client5.http.impl.classic.CloseableHttpClient;
import org.apache.hc.client5.http.impl.classic.HttpClients;
import org.apache.hc.client5.http.impl.io.PoolingHttpClientConnectionManagerBuilder;
import org.apache.hc.client5.http.io.HttpClientConnectionManager;
import org.apache.hc.client5.http.ssl.SSLConnectionSocketFactory;
import org.apache.hc.client5.http.ssl.TrustAllStrategy;
import org.apache.hc.core5.ssl.SSLContextBuilder;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.HttpComponentsClientHttpRequestFactory;
import org.springframework.web.client.RestTemplate;

import javax.net.ssl.SSLContext;
import java.io.FileWriter;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Moves the HCR and CRM tickets from the old issue types / sub-types to the final ones of
 * {@code Ticket Migration Final.xlsx}: HCR tickets to the facility user set (ServiceDefs with channel HF), CRM
 * tickets to the CRM set. RMS tickets keep theirs: rms-service still raises the old codes.
 * <p>
 * The mapping is {@code migration-data/ticket_issue_type_migration.json}: the workbook's labels resolved to
 * codes, keyed on the old type (upper case) and sub-type per reporter type. A row with {@code "keep": true}
 * is a code the workbook keeps (its new code is the old one, or the row says Remove). Tickets on a code
 * the mapping does not have are left alone and listed in the log. The labels are those of
 * {@code docs/incident-management/issue-types/issue_types.json}; a kept row with labels is a final code, and
 * the Elasticsearch documents of its tickets get those labels too. A kept row without labels (Remove) is
 * left alone.
 * <p>
 * A ticket without a reporter type (raised before the column existed) first gets the one im-services would
 * have set, from its reporter's roles: RMS → RMS, COMPLAINT_ASSESSOR → CRM, any other user → HCR, reporter
 * not found → CRM.
 * <p>
 * The database part runs in one transaction and records every ticket it changes in
 * {@value #BACKUP_TABLE} (old and new values), which is also what the Elasticsearch part reads and what a
 * rollback restores from. Both parts can be run again: the database only changes tickets still on an old
 * code, and the Elasticsearch documents are set from the backup table. Requires {@code EGOV_ES_HOST} (and
 * optional {@code EGOV_ES_USERNAME} / {@code EGOV_ES_PASSWORD}), like the other ES migrations.
 * <p>
 * Rollback:
 * <pre>
 * UPDATE eg_incident_v2 i SET incidenttype = b.old_incidenttype, incidentsubtype = b.old_incidentsubtype
 *   FROM eg_incident_v2_issue_type_migration_bkp b WHERE b.id = i.id AND b.new_incidenttype IS NOT NULL;
 * UPDATE eg_incident_v2 i SET reportertype = NULL
 *   FROM eg_incident_v2_issue_type_migration_bkp b WHERE b.id = i.id AND b.reportertype_derived;
 * </pre>
 */
@Slf4j
public class V20261230120000__migrate_ticket_issue_types_by_reporter_type extends BaseJavaMigration {

    static final String MAPPING_RESOURCE = "migration-data/ticket_issue_type_migration.json";
    static final String BACKUP_TABLE = "eg_incident_v2_issue_type_migration_bkp";
    static final Set<String> MIGRATED_REPORTER_TYPES = Set.of("HCR", "CRM");

    private static final String[] ES_INDICES = {
            "computed-sla-im-services-write",
            "audit-computed-sla-im-services-write"
    };
    private static final int ES_BATCH = 500;

    /** The reporter type im-services sets (EnrichmentService), from the reporter's roles. */
    static final String DERIVED_REPORTER_TYPE = "CASE"
            + " WHEN EXISTS (SELECT 1 FROM eg_user u JOIN eg_userrole_v1 r ON r.user_id = u.id AND r.user_tenantid = u.tenantid"
            + "   WHERE u.uuid = i.accountid AND r.role_code = 'RMS') THEN 'RMS'"
            + " WHEN EXISTS (SELECT 1 FROM eg_user u JOIN eg_userrole_v1 r ON r.user_id = u.id AND r.user_tenantid = u.tenantid"
            + "   WHERE u.uuid = i.accountid AND r.role_code = 'COMPLAINT_ASSESSOR') THEN 'CRM'"
            + " WHEN EXISTS (SELECT 1 FROM eg_user u WHERE u.uuid = i.accountid) THEN 'HCR'"
            + " ELSE 'CRM' END";

    private static final String MAP_MATCH = "m.reportertype = i.reportertype AND m.old_incidenttype = UPPER(i.incidenttype)"
            + " AND m.old_incidentsubtype = i.incidentsubtype";

    private static final String TYPE_SCRIPT = "if (ctx._source.Data == null) { ctx._source.Data = [:]; } "
            + "if (ctx._source.Data.incident == null) { ctx._source.Data.incident = [:]; } "
            + "ctx._source.Data.incident.incidentType = params.type; "
            + "ctx._source.Data.incident.incidentSubType = params.subType; "
            + "ctx._source.Data.incident.incidentType_localized = params.typeLabel; "
            + "ctx._source.Data.incident.incidentSubType_localized = params.subTypeLabel; "
            + "if (ctx._source.Data.incidentType != null) { ctx._source.Data.incidentType = params.type; } "
            + "if (ctx._source.Data.incidentSubType != null) { ctx._source.Data.incidentSubType = params.subType; } "
            + "if (ctx._source.Data.indexView == null) { ctx._source.Data.indexView = [:]; } "
            + "ctx._source.Data.indexView.incidentType_localized = params.typeLabel; "
            + "ctx._source.Data.indexView.incidentSubType_localized = params.subTypeLabel;";

    /** For a ticket that keeps its code: only the labels change. */
    private static final String LABEL_SCRIPT = "if (ctx._source.Data == null) { ctx._source.Data = [:]; } "
            + "if (ctx._source.Data.incident == null) { ctx._source.Data.incident = [:]; } "
            + "ctx._source.Data.incident.incidentType_localized = params.typeLabel; "
            + "ctx._source.Data.incident.incidentSubType_localized = params.subTypeLabel; "
            + "if (ctx._source.Data.indexView == null) { ctx._source.Data.indexView = [:]; } "
            + "ctx._source.Data.indexView.incidentType_localized = params.typeLabel; "
            + "ctx._source.Data.indexView.incidentSubType_localized = params.subTypeLabel;";

    private static final String REPORTER_SCRIPT = "if (ctx._source.Data == null) { ctx._source.Data = [:]; } "
            + "if (ctx._source.Data.incident == null) { ctx._source.Data.incident = [:]; } "
            + "ctx._source.Data.incident.reporterType = params.reporterType;";

    /** One row of the mapping: an old code of a reporter type and the code (with labels) it moves to. */
    @Data
    static class IssueTypeMapping {
        private boolean keep;
        private String reporterType;
        private String oldType;
        private String oldSubType;
        private String newType;
        private String newSubType;
        private String newTypeLabel;
        private String newSubTypeLabel;
    }

    @Override
    public boolean canExecuteInTransaction() {
        return false;
    }

    @Override
    public void migrate(Context context) throws Exception {
        ObjectMapper objectMapper = new ObjectMapper();
        List<IssueTypeMapping> mappings = loadMappings(objectMapper);

        String logFileName = "ticket_issue_type_migration_" + LocalDateTime.now()
                .format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmmss")) + ".log";
        Path logsDir = Paths.get("logs");
        Files.createDirectories(logsDir);
        Path logFilePath = logsDir.resolve(logFileName).toAbsolutePath().normalize();

        try (PrintWriter out = initializeMigrationLogger(logFilePath)) {
            out.println("========================================");
            out.println("TICKET ISSUE TYPE MIGRATION (HCR / CRM)");
            out.println("Started at: " + LocalDateTime.now());
            out.println("Mapping rows: " + mappings.size());
            out.println("========================================\n");
            out.flush();

            migrateDatabase(context.getConnection(), mappings, out);
            updateElasticsearch(context.getConnection(), objectMapper, labelsByTarget(mappings),
                    labelsOfKeptCodes(mappings), out);

            out.println("\nCompleted at: " + LocalDateTime.now());
            out.flush();
        }
        log.info("Ticket issue type migration completed. Log: {}", logFilePath);
    }

    // ------------------------------------------------------------------------------------------ Mapping

    static List<IssueTypeMapping> loadMappings(ObjectMapper objectMapper) throws IOException {
        ClassLoader loader = V20261230120000__migrate_ticket_issue_types_by_reporter_type.class.getClassLoader();
        try (InputStream in = loader.getResourceAsStream(MAPPING_RESOURCE)) {
            if (in == null) {
                throw new IllegalStateException("Ticket issue type mapping not found on the classpath: " + MAPPING_RESOURCE);
            }
            List<IssueTypeMapping> mappings = objectMapper.readValue(in, new TypeReference<List<IssueTypeMapping>>() {});
            validate(mappings);
            return mappings;
        }
    }

    /**
     * Refuses a mapping that could not be applied in one pass: a row with a blank field or for a reporter
     * type that is not migrated, an old code listed twice, or a new code that is also an old code to move
     * (a re-run would then move the ticket again).
     */
    static void validate(List<IssueTypeMapping> mappings) {
        Set<String> listed = new HashSet<>();
        Set<String> sources = new HashSet<>();
        Set<String> targets = new HashSet<>();
        for (IssueTypeMapping m : mappings) {
            if (isBlank(m.getReporterType()) || isBlank(m.getOldType()) || isBlank(m.getOldSubType())
                    || (!m.isKeep() && (isBlank(m.getNewType()) || isBlank(m.getNewSubType())))) {
                throw new IllegalStateException("Incomplete mapping row: " + m);
            }
            if (!MIGRATED_REPORTER_TYPES.contains(m.getReporterType())) {
                throw new IllegalStateException("Mapping row for a reporter type that is not migrated: " + m);
            }
            if (!m.getOldType().equals(m.getOldType().toUpperCase())) {
                throw new IllegalStateException("Mapping old type must be upper case: " + m);
            }
            String source = key(m.getReporterType(), m.getOldType(), m.getOldSubType());
            if (!listed.add(source)) {
                throw new IllegalStateException("Old code listed twice: " + m);
            }
            if (!m.isKeep()) {
                sources.add(source);
                targets.add(key(m.getReporterType(), m.getNewType().toUpperCase(), m.getNewSubType()));
            }
        }
        targets.retainAll(sources);
        if (!targets.isEmpty()) {
            throw new IllegalStateException("New codes that are also old codes: " + targets);
        }
    }

    /** {type, sub-type} → {type label, sub-type label}, written to Elasticsearch. */
    static Map<List<String>, List<String>> labelsByTarget(List<IssueTypeMapping> mappings) {
        Map<List<String>, List<String>> labels = new HashMap<>();
        for (IssueTypeMapping m : mappings) {
            if (m.isKeep()) {
                continue;
            }
            labels.putIfAbsent(List.of(m.getNewType(), m.getNewSubType()),
                    List.of(orElse(m.getNewTypeLabel(), m.getNewType()), orElse(m.getNewSubTypeLabel(), m.getNewSubType())));
        }
        return labels;
    }

    /**
     * {reporter type, old type (upper case), sub-type} → {type label, sub-type label} of the kept codes that are
     * final codes: their tickets stay on the code, and only the labels in Elasticsearch change. A kept row
     * without labels (Remove) is not listed.
     */
    static Map<List<String>, List<String>> labelsOfKeptCodes(List<IssueTypeMapping> mappings) {
        Map<List<String>, List<String>> labels = new HashMap<>();
        for (IssueTypeMapping m : mappings) {
            if (m.isKeep() && !isBlank(m.getNewTypeLabel()) && !isBlank(m.getNewSubTypeLabel())) {
                labels.put(List.of(m.getReporterType(), m.getOldType(), m.getOldSubType()),
                        List.of(m.getNewTypeLabel(), m.getNewSubTypeLabel()));
            }
        }
        return labels;
    }

    // ----------------------------------------------------------------------------------------- Database

    private void migrateDatabase(Connection connection, List<IssueTypeMapping> mappings, PrintWriter out) throws SQLException {
        boolean autoCommit = connection.getAutoCommit();
        connection.setAutoCommit(false);
        try {
            long now = System.currentTimeMillis();
            try (Statement st = connection.createStatement()) {
                st.execute("CREATE TABLE IF NOT EXISTS " + BACKUP_TABLE + " ("
                        + " id VARCHAR(64) PRIMARY KEY,"
                        + " incidentid VARCHAR(64),"
                        + " reportertype VARCHAR(64),"
                        + " reportertype_derived BOOLEAN NOT NULL DEFAULT FALSE,"
                        + " old_incidenttype VARCHAR(256),"
                        + " old_incidentsubtype VARCHAR(256),"
                        + " new_incidenttype VARCHAR(256),"
                        + " new_incidentsubtype VARCHAR(256),"
                        + " migrated_at BIGINT NOT NULL)");
                // Codes to move, and every code the workbook covers (moved or kept), for the log.
                st.execute("CREATE TEMP TABLE ticket_issue_type_map ("
                        + " reportertype VARCHAR(64), old_incidenttype VARCHAR(256), old_incidentsubtype VARCHAR(256),"
                        + " new_incidenttype VARCHAR(256), new_incidentsubtype VARCHAR(256)) ON COMMIT DROP");
                st.execute("CREATE TEMP TABLE ticket_issue_type_known ("
                        + " reportertype VARCHAR(64), incidenttype VARCHAR(256), incidentsubtype VARCHAR(256)) ON COMMIT DROP");
            }
            try (PreparedStatement move = connection.prepareStatement("INSERT INTO ticket_issue_type_map VALUES (?, ?, ?, ?, ?)");
                 PreparedStatement known = connection.prepareStatement("INSERT INTO ticket_issue_type_known VALUES (?, ?, ?)")) {
                for (IssueTypeMapping m : mappings) {
                    addKnown(known, m.getReporterType(), m.getOldType(), m.getOldSubType());
                    if (m.isKeep()) {
                        continue;
                    }
                    addKnown(known, m.getReporterType(), m.getNewType().toUpperCase(), m.getNewSubType());
                    move.setString(1, m.getReporterType());
                    move.setString(2, m.getOldType());
                    move.setString(3, m.getOldSubType());
                    move.setString(4, m.getNewType());
                    move.setString(5, m.getNewSubType());
                    move.addBatch();
                }
                move.executeBatch();
                known.executeBatch();
            }

            // 1. Reporter type of the tickets without one.
            int derived = update(connection, "INSERT INTO " + BACKUP_TABLE
                    + " (id, incidentid, reportertype, reportertype_derived, old_incidenttype, old_incidentsubtype, migrated_at)"
                    + " SELECT i.id, i.incidentid, " + DERIVED_REPORTER_TYPE + ", TRUE, i.incidenttype, i.incidentsubtype, " + now
                    + " FROM eg_incident_v2 i WHERE i.reportertype IS NULL"
                    + " ON CONFLICT (id) DO UPDATE SET reportertype = EXCLUDED.reportertype, reportertype_derived = TRUE");
            int filled = update(connection, "UPDATE eg_incident_v2 i SET reportertype = b.reportertype FROM " + BACKUP_TABLE
                    + " b WHERE b.id = i.id AND b.reportertype_derived AND i.reportertype IS NULL");
            out.println("Reporter type derived for " + derived + " tickets, set on " + filled);
            printCounts(connection, "SELECT reportertype, count(*) FROM " + BACKUP_TABLE
                    + " WHERE reportertype_derived GROUP BY reportertype ORDER BY reportertype", out);

            // 2. Issue type / sub-type of the HCR and CRM tickets still on an old code.
            update(connection, "INSERT INTO " + BACKUP_TABLE
                    + " (id, incidentid, reportertype, old_incidenttype, old_incidentsubtype, migrated_at)"
                    + " SELECT i.id, i.incidentid, i.reportertype, i.incidenttype, i.incidentsubtype, " + now
                    + " FROM eg_incident_v2 i JOIN ticket_issue_type_map m ON " + MAP_MATCH
                    + " ON CONFLICT (id) DO UPDATE SET old_incidenttype = EXCLUDED.old_incidenttype,"
                    + " old_incidentsubtype = EXCLUDED.old_incidentsubtype");
            update(connection, "UPDATE " + BACKUP_TABLE + " b SET new_incidenttype = m.new_incidenttype,"
                    + " new_incidentsubtype = m.new_incidentsubtype"
                    + " FROM eg_incident_v2 i JOIN ticket_issue_type_map m ON " + MAP_MATCH + " WHERE b.id = i.id");
            int migrated = update(connection, "UPDATE eg_incident_v2 i SET incidenttype = m.new_incidenttype,"
                    + " incidentsubtype = m.new_incidentsubtype FROM ticket_issue_type_map m WHERE " + MAP_MATCH);
            out.println("\nTickets moved to a new issue type: " + migrated);
            printCounts(connection, "SELECT reportertype, count(*) FROM " + BACKUP_TABLE
                    + " WHERE new_incidenttype IS NOT NULL GROUP BY reportertype ORDER BY reportertype", out);

            out.println("\nHCR / CRM tickets left on a code the mapping does not have (type | sub-type | tickets):");
            printCounts(connection, "SELECT i.reportertype || ' | ' || i.incidenttype || ' | ' || i.incidentsubtype, count(*)"
                    + " FROM eg_incident_v2 i WHERE i.reportertype IN ('HCR', 'CRM') AND NOT EXISTS ("
                    + "   SELECT 1 FROM ticket_issue_type_known k WHERE k.reportertype = i.reportertype"
                    + "   AND k.incidenttype = UPPER(i.incidenttype) AND k.incidentsubtype = i.incidentsubtype)"
                    + " GROUP BY 1 ORDER BY 2 DESC", out);

            printCounts(connection, "SELECT 'Tickets already carrying an assessed issue (kept as saved)', count(*)"
                    + " FROM eg_incident_v2 WHERE additionaldetails::jsonb ->> 'assessedIssue' IS NOT NULL", out);

            connection.commit();
            log.info("Ticket issue types: {} reporter types derived, {} tickets migrated", filled, migrated);
        } catch (SQLException | RuntimeException e) {
            connection.rollback();
            out.println("[FAILED] database part rolled back: " + e.getMessage());
            out.flush();
            throw e;
        } finally {
            connection.setAutoCommit(autoCommit);
        }
        out.flush();
    }

    private static void addKnown(PreparedStatement ps, String reporterType, String type, String subType) throws SQLException {
        ps.setString(1, reporterType);
        ps.setString(2, type);
        ps.setString(3, subType);
        ps.addBatch();
    }

    private static int update(Connection connection, String sql) throws SQLException {
        try (Statement st = connection.createStatement()) {
            return st.executeUpdate(sql);
        }
    }

    private static void printCounts(Connection connection, String sql, PrintWriter out) throws SQLException {
        try (Statement st = connection.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                out.println("  " + rs.getString(1) + ": " + rs.getLong(2));
            }
        }
    }

    // ------------------------------------------------------------------------------------ Elasticsearch

    private void updateElasticsearch(Connection connection, ObjectMapper objectMapper,
                                     Map<List<String>, List<String>> labels,
                                     Map<List<String>, List<String>> keptLabels, PrintWriter out) throws Exception {
        Map<String, List<String>> byReporterType = new LinkedHashMap<>();
        Map<List<String>, List<String>> byTarget = new LinkedHashMap<>();
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT incidentid, reportertype, reportertype_derived, new_incidenttype,"
                     + " new_incidentsubtype FROM " + BACKUP_TABLE + " WHERE incidentid IS NOT NULL ORDER BY incidentid")) {
            while (rs.next()) {
                String incidentId = rs.getString(1);
                if (rs.getBoolean(3)) {
                    byReporterType.computeIfAbsent(rs.getString(2), k -> new ArrayList<>()).add(incidentId);
                }
                if (rs.getString(4) != null) {
                    byTarget.computeIfAbsent(List.of(rs.getString(4), rs.getString(5)), k -> new ArrayList<>()).add(incidentId);
                }
            }
        }
        // Tickets on a kept code whose labels are listed: the database has nothing to change for them.
        Map<List<String>, List<String>> byKeptCode = new LinkedHashMap<>();
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT incidentid, reportertype, UPPER(incidenttype), incidentsubtype"
                     + " FROM eg_incident_v2 WHERE incidentid IS NOT NULL AND reportertype IN ('HCR', 'CRM')"
                     + " ORDER BY incidentid")) {
            while (rs.next()) {
                List<String> code = List.of(rs.getString(2), String.valueOf(rs.getString(3)), String.valueOf(rs.getString(4)));
                if (keptLabels.containsKey(code)) {
                    byKeptCode.computeIfAbsent(code, k -> new ArrayList<>()).add(rs.getString(1));
                }
            }
        }

        String esHost = getEnvOrDefault("EGOV_ES_HOST", "https://localhost:9200");
        HttpHeaders headers = buildAuthHeaders(getEnvOrDefault("EGOV_ES_USERNAME", ""), getEnvOrDefault("EGOV_ES_PASSWORD", ""));
        RestTemplate restTemplate = createRestTemplateWithDisabledSSL();
        log.info("Elasticsearch host: {}", esHost);

        out.println("\nElasticsearch:");
        for (String index : ES_INDICES) {
            int reporterUpdated = 0;
            for (Map.Entry<String, List<String>> e : byReporterType.entrySet()) {
                ObjectNode params = objectMapper.createObjectNode().put("reporterType", e.getKey());
                reporterUpdated += updateByIds(restTemplate, objectMapper, esHost, index, headers,
                        REPORTER_SCRIPT, params, e.getValue(), out);
            }
            int typeUpdated = 0;
            for (Map.Entry<List<String>, List<String>> e : byTarget.entrySet()) {
                List<String> target = e.getKey();
                List<String> label = labels.getOrDefault(target, target);
                ObjectNode params = objectMapper.createObjectNode()
                        .put("type", target.get(0)).put("subType", target.get(1))
                        .put("typeLabel", label.get(0)).put("subTypeLabel", label.get(1));
                typeUpdated += updateByIds(restTemplate, objectMapper, esHost, index, headers,
                        TYPE_SCRIPT, params, e.getValue(), out);
            }
            int labelUpdated = 0;
            for (Map.Entry<List<String>, List<String>> e : byKeptCode.entrySet()) {
                List<String> label = keptLabels.get(e.getKey());
                ObjectNode params = objectMapper.createObjectNode()
                        .put("typeLabel", label.get(0)).put("subTypeLabel", label.get(1));
                labelUpdated += updateByIds(restTemplate, objectMapper, esHost, index, headers,
                        LABEL_SCRIPT, params, e.getValue(), out);
            }
            out.println(String.format("  %s: reporterType set on %d documents, issue type on %d, labels on %d",
                    index, reporterUpdated, typeUpdated, labelUpdated));
            out.flush();
            log.info("Index {}: reporterType set on {} documents, issue type on {}, labels on {}",
                    index, reporterUpdated, typeUpdated, labelUpdated);
        }
    }

    /** Runs the script on the documents of the tickets, by batches; returns the number of documents updated. */
    private int updateByIds(RestTemplate restTemplate, ObjectMapper objectMapper, String esHost, String index,
                            HttpHeaders headers, String source, ObjectNode params, List<String> incidentIds,
                            PrintWriter out) throws Exception {
        String url = esHost + "/" + index + "/_update_by_query?conflicts=proceed&refresh=true";
        int updated = 0;
        for (int from = 0; from < incidentIds.size(); from += ES_BATCH) {
            List<String> batch = incidentIds.subList(from, Math.min(from + ES_BATCH, incidentIds.size()));
            ObjectNode body = objectMapper.createObjectNode();
            ObjectNode script = body.putObject("script");
            script.put("lang", "painless");
            script.put("source", source);
            script.set("params", params);
            ObjectNode bool = body.putObject("query").putObject("bool");
            ArrayNode should = bool.putArray("should");
            should.addObject().putObject("terms").set("Data.incident.incidentId.keyword", objectMapper.valueToTree(batch));
            should.addObject().putObject("terms").set("Data.incident.incidentId", objectMapper.valueToTree(batch));
            bool.put("minimum_should_match", 1);

            JsonNode response = restTemplate.postForObject(url,
                    new HttpEntity<>(objectMapper.writeValueAsString(body), headers), JsonNode.class);
            updated += response != null ? response.path("updated").asInt(0) : 0;
            if (response != null && response.path("failures").isArray() && response.path("failures").size() > 0) {
                out.println("  [FAILURES] " + index + ": " + response.path("failures"));
                out.flush();
                throw new IllegalStateException("Elasticsearch update failures on " + index + ": " + response.path("failures"));
            }
        }
        return updated;
    }

    private HttpHeaders buildAuthHeaders(String esUsername, String esPassword) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (!isBlank(esUsername) && !isBlank(esPassword)) {
            String encoded = Base64.getEncoder().encodeToString((esUsername + ":" + esPassword).getBytes(StandardCharsets.UTF_8));
            headers.set(HttpHeaders.AUTHORIZATION, "Basic " + encoded);
        }
        return headers;
    }

    private RestTemplate createRestTemplateWithDisabledSSL() throws Exception {
        SSLContext sslContext = SSLContextBuilder.create()
                .loadTrustMaterial(null, new TrustAllStrategy())
                .build();
        SSLConnectionSocketFactory sslSocketFactory = new SSLConnectionSocketFactory(sslContext, (hostname, session) -> true);
        HttpClientConnectionManager connectionManager = PoolingHttpClientConnectionManagerBuilder.create()
                .setSSLSocketFactory(sslSocketFactory)
                .build();
        CloseableHttpClient httpClient = HttpClients.custom().setConnectionManager(connectionManager).build();
        HttpComponentsClientHttpRequestFactory requestFactory = new HttpComponentsClientHttpRequestFactory(httpClient);
        requestFactory.setConnectTimeout(60000);
        requestFactory.setConnectionRequestTimeout(60000);
        return new RestTemplate(requestFactory);
    }

    // ------------------------------------------------------------------------------------------ Helpers

    private PrintWriter initializeMigrationLogger(Path logPath) throws IOException {
        Files.createDirectories(logPath.getParent());
        return new PrintWriter(new FileWriter(logPath.toFile(), true), true);
    }

    private static String getEnvOrDefault(String key, String defaultValue) {
        String value = System.getenv(key);
        return isBlank(value) ? defaultValue : value;
    }

    private static String key(String... parts) {
        return String.join("\u0000", parts);
    }

    private static String orElse(String value, String fallback) {
        return isBlank(value) ? fallback : value;
    }

    private static boolean isBlank(String value) {
        return value == null || value.trim().isEmpty();
    }
}
