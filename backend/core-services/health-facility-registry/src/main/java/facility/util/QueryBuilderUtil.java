package facility.util;

import facility.service.FacilityService;
import facility.web.models.FacilityBulkSearchCriteria;
import facility.web.models.FacilityScope;
import facility.web.models.FacilitySearchRequest;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.Optional;
import java.util.stream.IntStream;
@Slf4j
@Component
public class QueryBuilderUtil {

    @Autowired
    public static FacilityService facilityService;

    public static QueryBuilderResult buildWhereClause(FacilitySearchRequest request) {
        log.trace("Entering buildWhereClause method");
        StringBuilder whereClause = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();

        if (request.getTenantId() != null && !request.getTenantId().isBlank()) {
            whereClause.append(" AND tenant_id = ?");
            params.add(request.getTenantId());
        }

        if (request.getFacilityId() != null && !request.getFacilityId().isBlank()) {
            whereClause.append(" AND id = ?");
            params.add(request.getFacilityId());
        }

        if (request.getFacilityCategory() != null && !request.getFacilityCategory().isBlank()) {
            whereClause.append(" AND facility_category = ?");
            params.add(request.getFacilityCategory());
        }

        if (request.getFacilityName() != null && !request.getFacilityName().isBlank()) {
            whereClause.append(" AND facility_name ILIKE ?");
            params.add("%" + request.getFacilityName() + "%");
        }

        if (request.getHfrId() != null && !request.getHfrId().isBlank()) {
            whereClause.append(" AND hfr_id = ?");
            params.add(request.getHfrId());
        }

        if (request.getNinId() != null && !request.getNinId().isBlank()) {
            whereClause.append(" AND nin_id = ?");
            params.add(request.getNinId());
        }

        if (request.getFacilityPocName() != null && !request.getFacilityPocName().isBlank()) {
            whereClause.append(" AND facility_poc_name ILIKE ?");
            params.add("%" + request.getFacilityPocName() + "%");
        }

        if (request.getFacilityPocPhone() != null && !request.getFacilityPocPhone().isBlank()) {
            String encryptedMobileNumber = facilityService.encryptMobileNumber(request.getFacilityPocPhone());
            whereClause.append(" AND facility_poc_phone = ?");
            params.add(encryptedMobileNumber);
        }

        if (request.getFacilityPocEmail() != null && !request.getFacilityPocEmail().isBlank()) {
            whereClause.append(" AND facility_poc_email = ?");
            params.add(request.getFacilityPocEmail());
        }

        if (request.getFacilityPocUsername() != null && !request.getFacilityPocUsername().isBlank()) {
            whereClause.append(" AND facility_poc_username = ?");
            params.add(request.getFacilityPocUsername());
        }

        if (request.getFacilityStatus() != null && !request.getFacilityStatus().isBlank()) {
            whereClause.append(" AND facility_status = ?");
            params.add(request.getFacilityStatus());
        }

        if (request.getBoundaryCode() != null && !request.getBoundaryCode().isBlank()) {
            whereClause.append(" AND (boundary_code = ? OR boundary_code ILIKE ? ESCAPE '\\')");
            params.add(request.getBoundaryCode());
            params.add(request.getBoundaryCode() + "\\_%");
        }

        if (request.getIsOnmReady() != null) {
            whereClause.append(" AND is_onm_ready = ?");
            params.add(request.getIsOnmReady());
        }

        log.debug("Built WHERE clause with {} parameters", params.size());
        log.trace("Exiting buildWhereClause method");
        return new QueryBuilderResult(whereClause.toString(), params);
    }

    /**
     * Membership in a list of facility codes passed as one {@code text[]} parameter.
     *
     * A join on the unnested array, not {@code = ANY (?::text[])}. Once a prepared statement goes to
     * Postgres' generic plan - which pgjdbc's server-side statements do after a few runs - ANY over a
     * parameter is tested by walking the array for every row. With a state's 25,000 codes against
     * 150,000 facilities that took about 11 s per query, 65 s with a country-wide list, long enough to
     * exhaust the connection pool. The join hashes the list: about 0.1-0.2 s either way. An empty
     * list still matches nothing.
     */
    static final String IN_CODE_ARRAY = " IN (SELECT unnest(?::text[]))";

    public static QueryBuilderResult buildBulkWhereClause(FacilityBulkSearchCriteria criteria, RequestInfo requestInfo, List<String> onmNonReadyAllowedRoles) {
        return buildBulkWhereClause(criteria, requestInfo, onmNonReadyAllowedRoles, null, java.util.Collections.emptyMap());
    }

    public static QueryBuilderResult buildBulkWhereClause(FacilityBulkSearchCriteria criteria, RequestInfo requestInfo, List<String> onmNonReadyAllowedRoles, FacilityScope scope, Map<String, Set<String>> levelFilters) {
        log.trace("Entering buildBulkWhereClause method");
        StringBuilder whereClause = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();

        whereClause.append(" AND fac.is_active = ?");
        params.add(true);
        log.debug("Added is_active filter (true) to bulk WHERE clause");

        if (!CollectionUtils.isEmpty(criteria.getTenantIds())) {
            whereClause.append(" AND fac.tenant_id in ( ").append(createQuery(criteria.getTenantIds().size())).append(" )");
            params.addAll(criteria.getTenantIds());
            log.debug("Added {} tenant IDs to WHERE clause", criteria.getTenantIds().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityIds())) {
            whereClause.append(" AND fac.id in ( ").append(createQuery(criteria.getFacilityIds().size())).append(" )");
            params.addAll(criteria.getFacilityIds());
            log.debug("Added {} facility IDs to WHERE clause", criteria.getFacilityIds().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityCategory())) {
            whereClause.append(" AND fac.facility_category in ( ").append(createQuery(criteria.getFacilityCategory().size())).append(" )");
            params.addAll(criteria.getFacilityCategory());
            log.debug("Added {} facility categories to WHERE clause", criteria.getFacilityCategory().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityNames())) {
            whereClause.append(" AND fac.facility_name ILIKE ANY ( ARRAY [ ").append(createQuery(criteria.getFacilityNames().size())).append(" ] )");
            params.addAll(criteria.getFacilityNames().stream().map((facilityName) -> "%" + facilityName + "%").toList());
            log.debug("Added {} facility names to WHERE clause", criteria.getFacilityNames().size());
        }

        // One box over name and the three identifiers, partial and case-insensitive. Bracketed, so
        // the ORs stay inside this condition and everything else (filters, ONM, the jurisdiction
        // ceiling) still ANDs around it.
        String searchText = criteria.getSearchText() == null ? "" : criteria.getSearchText().trim();
        if (!searchText.isEmpty()) {
            whereClause.append(" AND (fac.facility_name ILIKE ? OR fac.hfr_id ILIKE ?"
                    + " OR fac.nin_id ILIKE ? OR fac.facility_poc_username ILIKE ?)");
            String pattern = "%" + escapeLike(searchText) + "%";
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            params.add(pattern);
            log.debug("Added search text to bulk WHERE clause");
        }

        if (!CollectionUtils.isEmpty(criteria.getHfrIds())) {
            whereClause.append(" AND hfr_id in ( ").append(createQuery(criteria.getHfrIds().size())).append(" )");
            params.addAll(criteria.getHfrIds());
            log.debug("Added {} HFR IDs to WHERE clause", criteria.getHfrIds().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getNinIds())) {
            whereClause.append(" AND nin_id in ( ").append(createQuery(criteria.getNinIds().size())).append(" )");
            params.addAll(criteria.getNinIds());
            log.debug("Added {} NIN IDs to WHERE clause", criteria.getNinIds().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityPocNames())) {
            whereClause.append(" AND facility_poc_name ILIKE ANY ( ARRAY [ ").append(createQuery(criteria.getFacilityPocNames().size())).append(" ] )");
            params.addAll(criteria.getFacilityPocNames().stream().map((facilityPocName) -> "%" + facilityPocName + "%").toList());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityPocPhones())) {
            whereClause.append(" AND facility_poc_phone in ( ").append(createQuery(criteria.getFacilityPocPhones().size())).append(" )");
            params.addAll(criteria.getFacilityPocPhones());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityPocEmails())) {
            whereClause.append(" AND facility_poc_email in ( ").append(createQuery(criteria.getFacilityPocEmails().size())).append(" )");
            params.addAll(criteria.getFacilityPocEmails());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityPocUsernames())) {
            whereClause.append(" AND fac.facility_poc_username in ( ").append(createQuery(criteria.getFacilityPocUsernames().size())).append(" )");
            params.addAll(criteria.getFacilityPocUsernames());
            log.debug("Added {} facility PoC usernames to WHERE clause", criteria.getFacilityPocUsernames().size());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityStatus())) {
            whereClause.append(" AND facility_status in ( ").append(createQuery(criteria.getFacilityStatus().size())).append(" )");
            params.addAll(criteria.getFacilityStatus());
        }

        if (!CollectionUtils.isEmpty(criteria.getBoundaryCodes())) {
            whereClause.append(" AND boundary_code in ( ").append(createQuery(criteria.getBoundaryCodes().size())).append(" )");
            params.addAll(criteria.getBoundaryCodes());
            log.debug("Added {} boundary codes to WHERE clause", criteria.getBoundaryCodes().size());
        }

        List<Role> currentUserRoles = Optional.ofNullable(requestInfo)
                .map(RequestInfo::getUserInfo)
                .map(User::getRoles)
                .orElse(Collections.emptyList());

        if (currentUserRoles.stream().noneMatch((role -> onmNonReadyAllowedRoles.contains(role.getCode())))) {
            whereClause.append(" AND is_onm_ready = ?");
            params.add(true);
            log.debug("Added is_onm_ready filter (true) based on user roles");

        } else if (criteria.getIsOnmReady() != null) {
            whereClause.append(" AND is_onm_ready = ?");
            params.add(criteria.getIsOnmReady());
            log.debug("Added is_onm_ready filter: {}", criteria.getIsOnmReady());
        }

        // Each hierarchy level the client filtered on becomes its own ANDed clause, so a facility
        // must sit beneath one of the states AND one of the districts AND one of the blocks. The
        // intersection is the SQL's job: a level that resolved to nothing yields an empty array
        // and matches nothing, with no special case to get wrong. boundaryCodes above is already
        // facility-level, so it goes straight to the column.
        if (levelFilters != null) {
            for (Map.Entry<String, Set<String>> level : levelFilters.entrySet()) {
                whereClause.append(" AND fac.boundary_code").append(IN_CODE_ARRAY);
                params.add(toPgTextArrayLiteral(level.getValue()));
                log.debug("Applied {} filter resolving to {} facility codes", level.getKey(), level.getValue().size());
            }
        }

        // The jurisdiction ceiling. INTERSECT, never union: a SEPARATE clause ANDed with everything
        // above. Do not be tempted to merge it into criteria.boundaryCodes - that would OR the two
        // together and let a crafted request widen its own scope, and the wrong version still looks
        // right in manual testing, because a scoped user sees their own facilities either way.
        if (scope != null && scope.isApplied()) {
            // One bind parameter whatever the ceiling size. A state expands to tens of thousands of
            // facility codes; as placeholders that would approach Postgres' 65535 parameter cap and
            // would print in full on the query log line below.
            whereClause.append(" AND fac.boundary_code").append(IN_CODE_ARRAY);
            params.add(toPgTextArrayLiteral(scope.ceiling()));
            log.debug("Applied jurisdiction ceiling of {} facility codes", scope.ceiling().size());
        }

        log.debug("Built bulk WHERE clause with {} parameters", params.size());
        log.trace("Exiting buildBulkWhereClause method");
        return new QueryBuilderResult(whereClause.toString(), params);
    }

    private static final String UPDATED_AT_COLUMN = "fac.updated_at";

    /** The {@code sortBy} values bulk search accepts, lower-cased, with what each orders on. */
    private static final Map<String, String> BULK_SORT_COLUMNS = Map.of(
            "createdat", "fac.created_at",
            "created_at", "fac.created_at",
            "updatedat", UPDATED_AT_COLUMN,
            "updated_at", UPDATED_AT_COLUMN,
            "facilityname", "LOWER(fac.facility_name)",
            "facility_name", "LOWER(fac.facility_name)");

    /**
     * Sort for bulk search, always ending in a unique tiebreaker. With no {@code sortBy}, or one not
     * in {@link #BULK_SORT_COLUMNS}, rows come by {@code updated_at}; the direction is descending
     * unless {@code sortOrder} is {@code asc}. The request's text never reaches the SQL: it only
     * picks a column from the list.
     *
     * <p>None of the sort columns is unique — facilities loaded in the same import share a
     * timestamp, names repeat, and rows with a null all land together under {@code NULLS LAST}.
     * Postgres may return tied rows in any order, and it need not be the same order across the
     * separate queries a LIMIT/OFFSET walk issues. A caller paging through the whole table would
     * then see some facilities twice and miss others entirely, with nothing in the response to
     * indicate it happened.
     *
     * <p>Appending {@code fac.id} makes the total order deterministic, so every row is returned
     * exactly once across a full scan.
     */
    public static String buildBulkSearchOrderBy(FacilityBulkSearchCriteria criteria) {
        String sortBy = criteria.getSortBy() == null ? "" : criteria.getSortBy().trim().toLowerCase(Locale.ROOT);
        String column = BULK_SORT_COLUMNS.getOrDefault(sortBy, UPDATED_AT_COLUMN);
        boolean asc = "asc".equalsIgnoreCase(criteria.getSortOrder());
        return " ORDER BY " + column + (asc ? " ASC " : " DESC ") + " NULLS LAST, fac.id ASC ";
    }

    /**
     * Escapes LIKE wildcards so the text is matched literally: a search for {@code 50%} or
     * {@code HC_1} finds those characters rather than treating them as patterns. Postgres' default
     * LIKE escape character is the backslash, so it is escaped first.
     */
    public static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    /**
     * Renders codes as a Postgres text array literal: {@code {"a","b"}}.
     *
     * An empty collection gives {@code {}}, which matches nothing - which is the correct reading of
     * a ceiling that resolved to nothing, and needs no special case at the call site.
     */
    public static String toPgTextArrayLiteral(Collection<String> values) {
        StringBuilder literal = new StringBuilder("{");
        boolean first = true;
        if (values != null) {
            for (String value : values) {
                if (value == null) {
                    continue;
                }
                if (!first) {
                    literal.append(',');
                }
                first = false;
                literal.append('"').append(value.replace("\\", "\\\\").replace("\"", "\\\"")).append('"');
            }
        }
        return literal.append('}').toString();
    }

    /**
     * This method returns a string with placeholders equal to the number of values that need to be put inside
     * "IN" clause
     *
     * @param size
     * @return
     */
    public static String createQuery(Integer size) {
        log.trace("Entering createQuery method with size: {}", size);
        StringBuilder builder = new StringBuilder();

        IntStream.range(0, size).forEach(i -> {
            builder.append(" ?");
            if (i != size - 1)
                builder.append(",");
        });

        String result = builder.toString();
        log.trace("Exiting createQuery method");
        return result;
    }
}
