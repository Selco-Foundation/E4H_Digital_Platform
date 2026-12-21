package facility.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Reads incident state to derive a facility's solar panel status.
 *
 * <p>Mirrors the rule used by the im-services-analytics Kafka listener
 * ({@code org.selco.e4h.service.IncidentService}): a facility is NON_FUNCTIONAL when at least one
 * OPEN incident for its boundary code is NON_FUNCTIONAL; ON_HOLD when it has open incidents and every
 * one of them is ON_HOLD; otherwise FUNCTIONAL.
 */
@Repository
@RequiredArgsConstructor
@Slf4j
public class IncidentStatusDao {

    private final JdbcTemplate jdbcTemplate;

    static final String FUNCTIONAL = "FUNCTIONAL";
    static final String NON_FUNCTIONAL = "NON_FUNCTIONAL";
    static final String ON_HOLD = "ON_HOLD";

    /**
     * Open == not in the closed set. Kept in sync with im-services-analytics
     * {@code IncidentQueryBuilder.CLOSED_STATUSES}.
     */
    private static final String OPEN_SYSTEM_FUNCTIONAL_COUNTS =
            "SELECT COUNT(*) AS open_count, " +
                    "       COUNT(*) FILTER (WHERE systemfunctional = ?) AS non_functional_count, " +
                    "       COUNT(*) FILTER (WHERE systemfunctional = ?) AS on_hold_count " +
                    "FROM public.eg_incident_v2 " +
                    "WHERE boundarycode = ? " +
                    "  AND applicationstatus NOT IN " +
                    "      ('RESOLVED', 'CLOSEDAFTERRESOLUTION', 'REJECTED', 'CLOSEDAFTERREJECTION')";

    /**
     * Creation time of the oldest still-open non-functional incident - i.e. when the facility went
     * non-functional. Every later non-functional ticket is a symptom of an outage that had already
     * started, so the minimum is the one that matters.
     *
     * <p>Scoped to the same open/non-functional set as {@link #OPEN_SYSTEM_FUNCTIONAL_COUNTS} so the two
     * can never disagree: {@code MIN} over an empty set yields {@code NULL}, exactly the value a
     * functional facility must publish.
     */
    private static final String OLDEST_OPEN_NON_FUNCTIONAL_CREATED_TIME =
            "SELECT MIN(createdtime) FROM public.eg_incident_v2 " +
                    "WHERE boundarycode = ? " +
                    "  AND systemfunctional = ? " +
                    "  AND applicationstatus NOT IN " +
                    "      ('RESOLVED', 'CLOSEDAFTERRESOLUTION', 'REJECTED', 'CLOSEDAFTERREJECTION')";

    /**
     * Open incidents on a facility per resolver they are handed to. {@code mapped_vendor_uuid} is
     * kept while a ticket sits in a pooled state, so a ticket waiting on someone else still counts
     * as the resolver's.
     */
    private static final String OPEN_COUNTS_BY_MAPPED_VENDOR =
            "SELECT mapped_vendor_uuid, COUNT(*) AS open_count " +
                    "FROM public.eg_incident_v2 " +
                    "WHERE boundarycode = ? " +
                    "  AND mapped_vendor_uuid = ANY (?) " +
                    "  AND applicationstatus NOT IN " +
                    "      ('RESOLVED', 'CLOSEDAFTERRESOLUTION', 'REJECTED', 'CLOSEDAFTERREJECTION') " +
                    "GROUP BY mapped_vendor_uuid";

    /**
     * How many open incidents on the facility each of the given resolvers holds, keyed by uuid.
     * Resolvers holding none are absent. Unlike the status lookups this does not fall back: a
     * failure propagates, so a caller guarding a write refuses it rather than assuming none.
     */
    public Map<String, Long> openIncidentCountsByMappedVendor(String boundaryCode, Collection<String> vendorUuids) {
        Map<String, Long> counts = new LinkedHashMap<>();
        if (boundaryCode == null || boundaryCode.isBlank() || vendorUuids == null || vendorUuids.isEmpty()) {
            return counts;
        }
        jdbcTemplate.query(OPEN_COUNTS_BY_MAPPED_VENDOR,
                ps -> {
                    ps.setString(1, boundaryCode);
                    ps.setArray(2, ps.getConnection().createArrayOf("text", vendorUuids.toArray()));
                },
                rs -> {
                    counts.put(rs.getString("mapped_vendor_uuid"), rs.getLong("open_count"));
                });
        return counts;
    }

    /**
     * A facility's solar panel state as derived from its incidents.
     *
     * @param status              {@code FUNCTIONAL}, {@code NON_FUNCTIONAL} or {@code ON_HOLD}
     * @param nonFunctionalSince  epoch millis the facility went non-functional, or {@code null} when
     *                            it is not non-functional. Returned together with {@code status} so callers
     *                            cannot pair a stale timestamp with a fresh status.
     */
    public record SolarPanelState(String status, Long nonFunctionalSince) {

        public boolean isNonFunctional() {
            return NON_FUNCTIONAL.equals(status);
        }
    }

    /**
     * Computes the solar panel status for the given facility boundary code.
     *
     * @param boundaryCode the facility's boundary code (matches {@code eg_incident_v2.boundarycode})
     * @return {@code NON_FUNCTIONAL} when any open incident is non-functional, {@code ON_HOLD} when every
     *         open incident is on hold, otherwise {@code FUNCTIONAL}.
     *         Falls back to {@code FUNCTIONAL} when the boundary code is blank or the lookup fails.
     */
    public String resolveSolarPanelStatus(String boundaryCode) {
        return resolveSolarPanelState(boundaryCode).status();
    }

    /**
     * Computes the solar panel status <em>and</em> the time the facility went non-functional.
     *
     * @return a {@link SolarPanelState}; falls back to {@code FUNCTIONAL} with a null timestamp when
     *         the boundary code is blank or the lookup fails.
     */
    public SolarPanelState resolveSolarPanelState(String boundaryCode) {
        if (boundaryCode == null || boundaryCode.isBlank()) {
            return new SolarPanelState(FUNCTIONAL, null);
        }
        try {
            Map<String, Object> counts = jdbcTemplate.queryForMap(
                    OPEN_SYSTEM_FUNCTIONAL_COUNTS, NON_FUNCTIONAL, ON_HOLD, boundaryCode);
            long open = ((Number) counts.get("open_count")).longValue();
            long nonFunctional = ((Number) counts.get("non_functional_count")).longValue();
            long onHold = ((Number) counts.get("on_hold_count")).longValue();
            if (nonFunctional == 0) {
                boolean onlyOnHold = open > 0 && onHold == open;
                return new SolarPanelState(onlyOnHold ? ON_HOLD : FUNCTIONAL, null);
            }
            Long nonFunctionalSince = jdbcTemplate.queryForObject(
                    OLDEST_OPEN_NON_FUNCTIONAL_CREATED_TIME,
                    new Object[]{boundaryCode, NON_FUNCTIONAL},
                    Long.class);
            return new SolarPanelState(NON_FUNCTIONAL, nonFunctionalSince);
        } catch (Exception e) {
            log.warn("Unable to derive solar panel status from incidents for boundaryCode={}; defaulting to {}: {}",
                    boundaryCode, FUNCTIONAL, e.getMessage());
            return new SolarPanelState(FUNCTIONAL, null);
        }
    }
}
