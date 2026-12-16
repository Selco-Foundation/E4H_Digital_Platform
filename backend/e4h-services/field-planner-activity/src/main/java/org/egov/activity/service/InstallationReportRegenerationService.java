package org.egov.activity.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.Document;
import org.egov.activity.web.models.Facility;
import org.egov.activity.web.models.InstallationReportRegenerateRequest;
import org.egov.activity.web.models.InstallationReportRegenerateResponse;
import org.egov.activity.web.models.InstallationReportRegenerateResult;
import org.egov.activity.web.models.ProcessInstance;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * One-off backfill: regenerates INSTALLATION_REPORT_BOM PDFs that were produced by an earlier
 * pdf-service template, so they pick up the current one (report title, District row, UoM column,
 * Asset Serial Number and warranty sections).
 * <p>
 * It deliberately writes nothing but the new PDFs in filestore. The fileStoreId lives only in
 * eg_wf_document_v2, whose persister has no update mapping, so the swap is handed to the DB
 * administrator as SQL instead.
 * <p>
 * What the regenerated report contains is whatever is in the database today. Checklist answers
 * that did not exist when the installation was completed - the warranty-card rows, for instance -
 * stay empty; this service does not invent them.
 */
@Service
@Slf4j
public class InstallationReportRegenerationService {

    private static final String INSTALLATION_REPORT_BOM_DOCUMENT_TYPE = "INSTALLATION_REPORT_BOM";
    private static final String DOCUMENT_TABLE = "eg_wf_document_v2";
    private static final String SYSTEM_TYPE_KEY = "systemType";

    /** BOM-&lt;activityFacilityId&gt;-&lt;epochMillis&gt;, as ActivityService#attachBomInstallationReportDocument builds it. */
    private static final Pattern DOCUMENT_UID_PATTERN = Pattern.compile("^BOM-(.+)-\\d+$");

    /**
     * Every value this service interpolates into the generated SQL must match: ids here are UUIDs
     * and filestore ids, so anything outside this set means the row is not what we think it is and
     * must not end up in a script a DBA runs against production.
     */
    private static final Pattern SQL_SAFE_VALUE = Pattern.compile("^[A-Za-z0-9._:\\-]+$");

    private static final DateTimeFormatter BACKUP_SUFFIX_FORMATTER =
            DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(ZoneOffset.UTC);

    private final ActivityService activityService;
    private final FacilityWorkflowService facilityWorkflowService;
    private final BomPdfService bomPdfService;
    private final ActivityConfiguration activityConfiguration;

    public InstallationReportRegenerationService(ActivityService activityService,
                                                 FacilityWorkflowService facilityWorkflowService,
                                                 BomPdfService bomPdfService,
                                                 ActivityConfiguration activityConfiguration) {
        this.activityService = activityService;
        this.facilityWorkflowService = facilityWorkflowService;
        this.bomPdfService = bomPdfService;
        this.activityConfiguration = activityConfiguration;
    }

    public InstallationReportRegenerateResponse regenerate(InstallationReportRegenerateRequest request) {
        if (!Boolean.TRUE.equals(activityConfiguration.getInstallationReportRegenerateEnabled())) {
            throw new CustomException("INSTALLATION_REPORT_REGENERATE_DISABLED",
                    "Installation report regeneration is disabled. Set activity.installation-report.regenerate.enabled=true for the duration of the backfill.");
        }

        RequestInfo requestInfo = request.getRequestInfo();
        String operatorUuid = operatorUuid(requestInfo);
        boolean dryRun = !Boolean.FALSE.equals(request.getDryRun());
        List<String> documentUids = distinctDocumentUids(request.getDocumentUids());
        String tenantId = resolveTenantId(request.getTenantId());

        log.info("Installation report regeneration starting for {} document(s), dryRun: {}", documentUids.size(), dryRun);

        // One facility and one workflow history read per facility, however many of its documents
        // the batch covers - resubmitted facilities carry several INSTALLATION_REPORT_BOM rows.
        Map<String, ActivityFacility> facilitiesById = new HashMap<>();
        Map<String, List<ProcessInstance>> historiesByFacilityId = new HashMap<>();

        List<InstallationReportRegenerateResult> results = new ArrayList<>();
        for (String documentUid : documentUids) {
            results.add(regenerateOne(requestInfo, documentUid, tenantId, facilitiesById, historiesByFacilityId));
        }

        List<InstallationReportRegenerateResult> regenerated = results.stream()
                .filter(result -> result.getStatus() == InstallationReportRegenerateResult.Status.REGENERATED)
                .collect(Collectors.toList());

        String sqlScript = null;
        if (!dryRun && !regenerated.isEmpty()) {
            // One timestamp for the whole script, so a row's own updateStatement is character for
            // character the one the DBA will run.
            long now = System.currentTimeMillis();
            sqlScript = buildSqlScript(regenerated, operatorUuid, now);
            regenerated.forEach(result -> result.setUpdateStatement(updateStatement(result, operatorUuid, now)));
        }

        log.info("Installation report regeneration finished: {} regenerated, {} failed",
                regenerated.size(), results.size() - regenerated.size());

        return InstallationReportRegenerateResponse.builder()
                .results(results)
                .totalCount(results.size())
                .regeneratedCount(regenerated.size())
                .failedCount(results.size() - regenerated.size())
                .dryRun(dryRun)
                .sqlScript(sqlScript)
                .build();
    }

    private InstallationReportRegenerateResult regenerateOne(RequestInfo requestInfo, String documentUid, String tenantId,
                                                             Map<String, ActivityFacility> facilitiesById,
                                                             Map<String, List<ProcessInstance>> historiesByFacilityId) {
        InstallationReportRegenerateResult.InstallationReportRegenerateResultBuilder result =
                InstallationReportRegenerateResult.builder().documentUid(documentUid);
        try {
            String activityFacilityId = activityFacilityIdFrom(documentUid);
            result.activityFacilityId(activityFacilityId);

            ActivityFacility activityFacility = facilitiesById.computeIfAbsent(activityFacilityId,
                    id -> loadActivityFacility(requestInfo, id, tenantId));
            result.facilityName(facilityName(activityFacility));
            result.systemType(systemType(activityFacility));

            List<ProcessInstance> history = historiesByFacilityId.computeIfAbsent(activityFacilityId,
                    id -> loadWorkflowHistory(requestInfo, activityFacility));
            ProcessInstance carrier = processInstanceCarrying(history, documentUid, activityFacilityId);
            result.processInstanceId(carrier.getId());
            result.oldFileStoreId(documentWithUid(carrier, documentUid).getFileStoreId());

            String newFileStoreId = bomPdfService.generateInstallationReportPdf(
                    requestInfo, activityFacility, reportInputDocuments(carrier));
            requireSqlSafe(newFileStoreId, "fileStoreId returned by pdf-service");

            log.info("Regenerated installation report for documentUid: {} - new fileStoreId: {}", documentUid, newFileStoreId);
            return result.newFileStoreId(newFileStoreId)
                    .status(InstallationReportRegenerateResult.Status.REGENERATED)
                    .build();
        } catch (Exception e) {
            log.error("Installation report regeneration failed for documentUid: {}", documentUid, e);
            return result.status(InstallationReportRegenerateResult.Status.FAILED)
                    .error(e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName())
                    .build();
        }
    }

    /**
     * The documents of the process instance that carries the report, minus the report itself.
     * <p>
     * This is exactly the set the live flow passes to the PDF: on a SUBMIT_REPORT_A/B transition
     * the workflow's own documents (installation images, asset handover, warranty card, completion
     * certificate) are both rendered into the report and persisted under that transition's
     * processinstanceid. Taking the union of the whole history instead would mix in images from
     * other submissions.
     */
    private List<Document> reportInputDocuments(ProcessInstance carrier) {
        if (carrier.getDocuments() == null) {
            return List.of();
        }
        return carrier.getDocuments().stream()
                .filter(Objects::nonNull)
                .filter(document -> !INSTALLATION_REPORT_BOM_DOCUMENT_TYPE.equalsIgnoreCase(document.getDocumentType()))
                .collect(Collectors.toList());
    }

    private ProcessInstance processInstanceCarrying(List<ProcessInstance> history, String documentUid, String activityFacilityId) {
        if (history != null) {
            for (ProcessInstance processInstance : history) {
                if (processInstance != null && hasDocumentWithUid(processInstance, documentUid)) {
                    return processInstance;
                }
            }
        }
        throw new CustomException("REPORT_DOCUMENT_NOT_IN_WORKFLOW",
                "documentUid " + documentUid + " is not on any workflow transition of activityFacility " + activityFacilityId);
    }

    private boolean hasDocumentWithUid(ProcessInstance processInstance, String documentUid) {
        return processInstance.getDocuments() != null && processInstance.getDocuments().stream()
                .filter(Objects::nonNull)
                .anyMatch(document -> documentUid.equals(document.getDocumentUid()));
    }

    private Document documentWithUid(ProcessInstance processInstance, String documentUid) {
        return processInstance.getDocuments().stream()
                .filter(Objects::nonNull)
                .filter(document -> documentUid.equals(document.getDocumentUid()))
                .findFirst()
                .orElseThrow(() -> new CustomException("REPORT_DOCUMENT_NOT_IN_WORKFLOW",
                        "documentUid " + documentUid + " disappeared from process instance " + processInstance.getId()));
    }

    private ActivityFacility loadActivityFacility(RequestInfo requestInfo, String activityFacilityId, String tenantId) {
        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(ActivityFacilitySearchCriteria.builder()
                        .ids(List.of(activityFacilityId))
                        .tenantId(tenantId)
                        .build())
                .build();
        // Unscoped, like the workflow-update re-read: the caller named these documents explicitly,
        // so a missing assignment row must not read as "facility not found".
        List<ActivityFacility> activityFacilities = activityService.searchActivityFacility(searchRequest,
                activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(), tenantId, false, null, false);
        if (activityFacilities == null || activityFacilities.isEmpty()) {
            throw new CustomException("FACILITY_NOT_FOUND", "Activity Facility not found with ID: " + activityFacilityId);
        }
        return activityFacilities.get(0);
    }

    private List<ProcessInstance> loadWorkflowHistory(RequestInfo requestInfo, ActivityFacility activityFacility) {
        List<ProcessInstance> history = facilityWorkflowService.getProcessInstanceById(activityFacility.getId(),
                activityFacility.getTenantId(), requestInfo, activityConfiguration.getMaxLimit());
        if (history == null || history.isEmpty()) {
            throw new CustomException("WORKFLOW_HISTORY_NOT_FOUND",
                    "No workflow history found for activityFacility " + activityFacility.getId());
        }
        return history;
    }

    private String activityFacilityIdFrom(String documentUid) {
        requireSqlSafe(documentUid, "documentUid");
        Matcher matcher = DOCUMENT_UID_PATTERN.matcher(documentUid);
        if (!matcher.matches()) {
            throw new CustomException("INVALID_DOCUMENT_UID",
                    "documentUid '" + documentUid + "' is not shaped BOM-<activityFacilityId>-<epochMillis>");
        }
        return matcher.group(1);
    }

    private List<String> distinctDocumentUids(List<String> documentUids) {
        List<String> distinct = new ArrayList<>(new LinkedHashSet<>(documentUids == null ? List.<String>of() : documentUids.stream()
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(uid -> !uid.isEmpty())
                .collect(Collectors.toList())));
        if (distinct.isEmpty()) {
            throw new CustomException("DOCUMENT_UIDS_REQUIRED", "documentUids must hold at least one value");
        }
        Integer maxBatchSize = activityConfiguration.getInstallationReportRegenerateMaxBatchSize();
        if (maxBatchSize != null && distinct.size() > maxBatchSize) {
            throw new CustomException("DOCUMENT_UIDS_BATCH_TOO_LARGE",
                    "documentUids holds " + distinct.size() + " values; this endpoint generates one PDF per value, "
                            + "so it accepts at most " + maxBatchSize + " per call. Split the backfill into batches.");
        }
        return distinct;
    }

    private String operatorUuid(RequestInfo requestInfo) {
        String uuid = requestInfo != null && requestInfo.getUserInfo() != null ? requestInfo.getUserInfo().getUuid() : null;
        if (uuid == null || uuid.isBlank()) {
            throw new CustomException("USER_INFO_REQUIRED",
                    "RequestInfo.userInfo.uuid is required - it is written to eg_wf_document_v2.lastmodifiedby");
        }
        requireSqlSafe(uuid, "RequestInfo.userInfo.uuid");
        return uuid;
    }

    private void requireSqlSafe(String value, String what) {
        if (value == null || !SQL_SAFE_VALUE.matcher(value).matches()) {
            throw new CustomException("UNSAFE_SQL_VALUE",
                    what + " '" + value + "' holds characters that are not allowed in a generated SQL literal");
        }
    }

    private String resolveTenantId(String tenantId) {
        return (tenantId == null || tenantId.isBlank()) ? activityConfiguration.getTenantId() : tenantId;
    }

    private String facilityName(ActivityFacility activityFacility) {
        Facility facility = activityFacility.getFacility();
        return facility != null ? facility.getFacilityName() : null;
    }

    private String systemType(ActivityFacility activityFacility) {
        Object systemType = activityFacility.getAdditionalDetails() != null
                ? activityFacility.getAdditionalDetails().get(SYSTEM_TYPE_KEY) : null;
        return systemType != null ? String.valueOf(systemType) : null;
    }

    private String updateStatement(InstallationReportRegenerateResult result, String operatorUuid, long now) {
        return "UPDATE " + DOCUMENT_TABLE + "\n"
                + "   SET filestoreid = '" + result.getNewFileStoreId() + "',\n"
                + "       lastmodifiedby = '" + operatorUuid + "',\n"
                + "       lastmodifiedtime = " + now + "\n"
                + " WHERE documentuid = '" + result.getDocumentUid() + "';";
    }

    /**
     * Snapshot, updates, verification and rollback, in the order the DB administrator runs them.
     * Only regenerated rows appear: a failed document keeps its current fileStoreId.
     */
    private String buildSqlScript(List<InstallationReportRegenerateResult> regenerated, String operatorUuid, long now) {
        String backupTable = DOCUMENT_TABLE + "_bom_backup_" + BACKUP_SUFFIX_FORMATTER.format(Instant.ofEpochMilli(now));
        String uidList = regenerated.stream()
                .map(result -> "    '" + result.getDocumentUid() + "'")
                .collect(Collectors.joining(",\n"));

        StringBuilder script = new StringBuilder();
        script.append("-- Installation report backfill, generated ").append(Instant.ofEpochMilli(now)).append('\n');
        script.append("-- ").append(regenerated.size()).append(" row(s) of ").append(DOCUMENT_TABLE)
                .append(" with documenttype = '").append(INSTALLATION_REPORT_BOM_DOCUMENT_TYPE).append("'.\n");
        script.append("-- Run the sections in order. Keep ").append(backupTable).append(" until the new reports are\n");
        script.append("-- signed off: section 4 rolls back from it, and the superseded PDFs are still in filestore.\n\n");

        script.append("-- 1. SNAPSHOT\n");
        script.append("CREATE TABLE ").append(backupTable).append(" AS\n");
        script.append("SELECT * FROM ").append(DOCUMENT_TABLE).append('\n');
        script.append(" WHERE documentuid IN (\n").append(uidList).append("\n);\n\n");

        script.append("-- 2. UPDATE - every statement must report \"UPDATE 1\"\n");
        for (InstallationReportRegenerateResult result : regenerated) {
            script.append("-- ").append(result.getActivityFacilityId())
                    .append(result.getFacilityName() != null ? " (" + result.getFacilityName() + ")" : "")
                    .append(" : ").append(result.getOldFileStoreId()).append(" -> ").append(result.getNewFileStoreId()).append('\n');
            script.append(updateStatement(result, operatorUuid, now)).append("\n\n");
        }

        script.append("-- 3. VERIFY - expect ").append(regenerated.size())
                .append(" row(s), each filestoreid matching the new value above\n");
        script.append("SELECT documentuid, filestoreid, lastmodifiedtime\n");
        script.append("  FROM ").append(DOCUMENT_TABLE).append('\n');
        script.append(" WHERE documentuid IN (\n").append(uidList).append("\n)\n");
        script.append(" ORDER BY documentuid;\n\n");

        script.append("-- 4. ROLLBACK - only if the new reports are rejected\n");
        script.append("-- UPDATE ").append(DOCUMENT_TABLE).append(" d\n");
        script.append("--    SET filestoreid = b.filestoreid,\n");
        script.append("--        lastmodifiedby = b.lastmodifiedby,\n");
        script.append("--        lastmodifiedtime = b.lastmodifiedtime\n");
        script.append("--   FROM ").append(backupTable).append(" b\n");
        script.append("--  WHERE d.id = b.id;\n");
        return script.toString();
    }
}
