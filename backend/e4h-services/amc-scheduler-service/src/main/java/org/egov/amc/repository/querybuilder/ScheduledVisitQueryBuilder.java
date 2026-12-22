package org.egov.amc.repository.querybuilder;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.amc.config.AMCServiceConfiguration;
import org.egov.amc.util.SearchTextUtil;
import org.egov.amc.util.SystemRequestInfo;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
import org.egov.common.contract.request.User;
import org.egov.common.models.core.URLParams;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.stream.Collectors;

import static org.egov.amc.util.AmcConstants.DOT;
import static org.egov.amc.util.AmcConstants.PROJECT_MANAGER;

@Component
@Slf4j
@RequiredArgsConstructor
public class ScheduledVisitQueryBuilder {

    private static final String FETCH_SCHEDULED_VISIT_QUERY = "SELECT sv.id AS sv_visit_id, sv.tenant_id AS sv_tenant_id, sv.amc_configuration_id AS sv_amc_configuration_id, sv.facility_id AS sv_facility_id, " +
            "sv.facility_name AS sv_facility_name, sv.project_id AS sv_project_id, sv.visit_number AS sv_visit_number, sv.scheduled_date AS sv_scheduled_date, sv.actual_visit_date AS sv_actual_visit_date, sv.last_scheduled_visit_date AS sv_last_scheduled_visit_date," +
            " sv.status AS sv_status, sv.is_active AS sv_is_active, sv.visit_report AS sv_visit_report, sv.created_by AS sv_created_by, sv.created_time AS sv_created_time, sv.last_modified_by AS sv_last_modified_by, sv.last_modified_time AS sv_last_modified_time, " +
            "ac.id AS amc_id, ac.tenant_id AS amc_tenant_id, ac.vendor_id as amc_vendor_id, ac.facility_id as amc_facility_id, ac.project_id as amc_project_id, ac.asset_types as amc_asset_types, ac.duration_months as amc_duration_months, " +
            "ac.visit_frequency_months as amc_visit_frequency_months, ac.configuration_start_date as amc_configuration_start_date, ac.configuration_end_date as amc_configuration_end_date, ac.status AS amc_status, ac.additional_details AS amc_additional_details, ac.geography_details AS amc_geography_details, ac.created_by AS amc_created_by," +
            "ac.created_time AS amc_created_time, ac.last_modified_by AS amc_last_modified_by, ac.last_modified_time AS amc_last_modified_time, " +
            "f.id as facility_id, f.facility_name, f.facility_type, f.facility_category, f.facility_subtype, f.facility_ownership, f.facility_region, f.facility_details, f.boundary_code, f.is_active AS facility_is_active, " +
            "f.facility_poc_name, f.facility_poc_phone, f.facility_poc_email, f.facility_status, f.hfr_id, f.nin_id, " +
            "COALESCE(" +
            "        jsonb_agg( " +
            "            jsonb_build_object( " +
            "                'id', sva.id, " +
            "                'tenantId', sva.tenant_id, " +
            "                'scheduledVisitId', sva.scheduled_visit_id, " +
            "                'assignedUser', sva.assigned_user, " +
            "                'isActive', sva.is_active, " +
            "                'createdBy', sva.created_by, " +
            "                'createdTime', sva.created_time, " +
            "                'lastModifiedBy', sva.last_modified_by, " +
            "                'lastModifiedTime', sva.last_modified_time " +
            "            ) " +
            "        ) FILTER (WHERE sva.id IS NOT NULL), " +
            "        '[]'::jsonb " +
            "    ) AS assignments " +
            " " +
            "FROM scheduled_visits sv LEFT JOIN amc_configuration ac ON sv.amc_configuration_id = ac.id LEFT JOIN facility f ON sv.facility_id = f.id LEFT JOIN scheduled_visit_assignments sva ON sv.id = sva.scheduled_visit_id " +
            "LEFT JOIN scheduled_visits sv_next ON sv_next.amc_configuration_id = sv.amc_configuration_id AND sv_next.visit_number = sv.visit_number + 1 ";
    /**
     * A visit is delayed when it is still open (not EXPIRED, not APPROVED), its scheduled date has
     * passed, and the next visit of the same configuration is not due yet. Binds: now, now. Shared
     * by the search's delayed=true filter and the summary's delayed count.
     */
    static final String DELAYED_PREDICATE = " ( sv.status NOT IN ('EXPIRED','APPROVED') " +
            " AND sv.scheduled_date < ? " +
            " AND (sv_next.scheduled_date IS NULL OR sv_next.scheduled_date > ?) ) ";

    private static final String SCHEDULED_VISIT_STATUS_SUMMARY_QUERY = "SELECT sv.status AS status, COUNT(DISTINCT sv.id) AS occurrences, " +
            "COUNT(DISTINCT sv.id) FILTER (WHERE" + DELAYED_PREDICATE + ") AS delayed " +
            "FROM scheduled_visits sv LEFT JOIN amc_configuration ac ON sv.amc_configuration_id = ac.id LEFT JOIN facility f ON sv.facility_id = f.id LEFT JOIN scheduled_visit_assignments sva ON sv.id = sva.scheduled_visit_id " +
            "LEFT JOIN scheduled_visits sv_next ON sv_next.amc_configuration_id = sv.amc_configuration_id AND sv_next.visit_number = sv.visit_number + 1 ";

    private static final String SCHEDULED_VISIT_COUNT_QUERY = "SELECT COUNT(DISTINCT sv.id) FROM scheduled_visits sv LEFT JOIN amc_configuration ac ON sv.amc_configuration_id = ac.id LEFT JOIN facility f ON sv.facility_id = f.id LEFT JOIN scheduled_visit_assignments sva ON sv.id = sva.scheduled_visit_id " +
            "LEFT JOIN scheduled_visits sv_next ON sv_next.amc_configuration_id = sv.amc_configuration_id AND sv_next.visit_number = sv.visit_number + 1 ";

    static final String[] SEARCH_TEXT_COLUMNS = {"COALESCE(sv.facility_name, f.facility_name)", "f.hfr_id", "f.nin_id"};

    private final String paginationWrapper = "SELECT * FROM " +
            "(SELECT *, DENSE_RANK() OVER (" +
            "ORDER BY " +
            "CASE " +
            "WHEN sv_status IN ('PENDING_APPROVAL', 'PENDING_OTP_APPROVAL') THEN 0 " +
            "WHEN sv_status = 'SCHEDULED' THEN 2 " +
            "ELSE 1 " +
            "END ASC, " +
            "sv_last_modified_time DESC, " +
            "sv_visit_id" +
            ") offset_ " +
            "FROM ({}) result) result_offset " +
            "WHERE offset_ > ? AND offset_ <= ?";

    private final AMCServiceConfiguration config;

    /* Add WHERE clause before first condition, ADD and for subsequent conditions. Do not add AND before any condition and after "(" */
    private static void addClauseIfRequired(List<Object> values, StringBuilder queryString) {
        if (values.isEmpty())
            queryString.append(" WHERE ");
        else if (queryString.toString().lastIndexOf("(") != (queryString.toString().trim().length() - 1)) {
            queryString.append(" AND");
        }
    }

    /**
     * Excludes soft-deleted visits, and visits whose AMC configuration was itself soft-deleted,
     * unless includeDeleted is requested. Visits with no configuration link at all are left visible -
     * hiding them would be a silent behaviour change for data that predates the soft delete.
     */
    private static void addIsActiveConfigurationCondition(StringBuilder queryBuilder, List<Object> preparedStmtList, Boolean includeDeleted) {
        if (Boolean.TRUE.equals(includeDeleted)) {
            return;
        }
        addClauseIfRequired(preparedStmtList, queryBuilder);
        queryBuilder.append(" sv.is_active = true AND (ac.id IS NULL OR ac.is_active = true) ");
    }

    /* Add conditional clause */
    private static void addConditionalClause(List<Object> values, StringBuilder queryString) {
        if (values.isEmpty())
            queryString.append(" WHERE ");
        else {
            queryString.append(" OR ");
        }
    }

    private static void addClause(String tenantId, List<Object> preparedStmtList, StringBuilder queryBuilder) {
        if (StringUtils.isNotBlank(tenantId)) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            if (!tenantId.contains(DOT)) {
                log.debug("Adding state level tenant clause for tenantId: {}", tenantId);
                queryBuilder.append(" sv.tenant_id like ? ");
                preparedStmtList.add(tenantId + '%');
            } else {
                log.debug("Adding city level tenant clause for tenantId: {}", tenantId);
                queryBuilder.append(" sv.tenant_id=? ");
                preparedStmtList.add(tenantId);
            }
        }
    }

    public String getScheduledVisitSearchQuery(ScheduledVisitSearchRequest request, URLParams urlParams, List<Object> preparedStmtList) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        log.trace("Entering getScheduledVisitSearchQuery method, isCountQuery: {}", criteria.isCountQuery());
        //This uses a ternary operator to choose between SCHEDULED_VISIT_COUNT_QUERY or FETCH_FIELDPLAN_QUERY based on the value of isCountQuery.
        String query = criteria.isCountQuery() ? SCHEDULED_VISIT_COUNT_QUERY : FETCH_SCHEDULED_VISIT_QUERY;
        StringBuilder queryBuilder = buildFilteredQuery(query, request, urlParams, preparedStmtList, System.currentTimeMillis());

        if (criteria.isCountQuery()) {
            return queryBuilder.toString();
        }

        String groupBy = " GROUP BY sv.id, sv.tenant_id, sv.amc_configuration_id, sv.facility_id,sv.project_id,  " +
                "    sv.facility_name, sv.visit_number, sv.scheduled_date, sv.actual_visit_date, sv.status, sv.is_active, sv.last_scheduled_visit_date, " +
                "    sv.visit_report, sv.created_by, sv.created_time, sv.last_modified_by, sv.last_modified_time, " +
                "\n" +
                "    ac.id, ac.tenant_id, ac.vendor_id, ac.facility_id, ac.project_id, " +
                "    ac.asset_types, ac.duration_months, ac.visit_frequency_months, " +
                "    ac.configuration_start_date, ac.configuration_end_date, ac.status, " +
                "    ac.additional_details, ac.geography_details, ac.created_by, ac.created_time, ac.last_modified_by, ac.last_modified_time," +
                "    f.id, f.facility_name, f.facility_type, f.facility_category, " +
                "    f.facility_subtype, f.facility_ownership, f.facility_region, " +
                "    f.facility_details, f.boundary_code, f.is_active, " +
                "    f.facility_poc_name, f.facility_poc_phone, f.facility_poc_email, f.facility_status, f.hfr_id, f.nin_id";

        queryBuilder.append(groupBy);

        //Wrap constructed SQL query with where criteria in pagination query
        return addPaginationWrapper(queryBuilder.toString(), preparedStmtList, urlParams.getLimit(), urlParams.getOffset(), criteria.getSortDirection());
    }

    /**
     * Visit counts per status over exactly the visits /_search returns to the caller (same filters,
     * same scope, deleted ones excluded), plus how many of them are delayed - see DELAYED_PREDICATE.
     * COUNT(DISTINCT) because the assignment join can repeat a visit.
     *
     * @param nowMillis the instant "delayed" is judged at
     */
    public String getScheduledVisitStatusSummaryQuery(ScheduledVisitSearchRequest request, URLParams urlParams, List<Object> preparedStmtList, long nowMillis) {
        List<Object> whereBinds = new ArrayList<>();
        StringBuilder queryBuilder = buildFilteredQuery(SCHEDULED_VISIT_STATUS_SUMMARY_QUERY, request, urlParams, whereBinds, nowMillis);
        queryBuilder.append(" GROUP BY sv.status");
        // The FILTER's two binds come first in the statement, before every WHERE bind. They cannot
        // go in the same list up front: addClauseIfRequired reads an empty list as "no WHERE yet".
        preparedStmtList.add(nowMillis);
        preparedStmtList.add(nowMillis);
        preparedStmtList.addAll(whereBinds);
        return queryBuilder.toString();
    }

    private StringBuilder buildFilteredQuery(String query, ScheduledVisitSearchRequest request, URLParams urlParams, List<Object> preparedStmtList, long nowMillis) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        StringBuilder queryBuilder = new StringBuilder(query);
        log.debug("Building scheduled visit search query, tenantId: {}", criteria.getTenantId());

        // Get user info
        var userInfo = request.getRequestInfo().getUserInfo();
        String userUuid = userInfo.getUuid();
        boolean isProjectManager = false;
        if (userInfo.getRoles() != null) {
            isProjectManager = userInfo.getRoles().stream().anyMatch(role -> PROJECT_MANAGER.equalsIgnoreCase(role.getCode()));
        }
        boolean isSystemCaller = isSystemCaller(userInfo);

//        if (!isProjectManager) {
//            queryBuilder.append("JOIN project_staff ps ON ps.projectid = prj.id ");
//        }

        addClause(criteria.getTenantId(), preparedStmtList, queryBuilder);
        extracted(urlParams.getLastChangedSince(), preparedStmtList, criteria, queryBuilder, nowMillis, userUuid, isProjectManager, isSystemCaller);

        // Visits of a soft-deleted configuration must disappear with it - otherwise a field agent
        // would keep seeing visits to carry out for a contract that no longer exists. The rows stay in
        // the database (that is the point of the soft delete); they are simply filtered out here.
        // ac.id IS NULL keeps pre-existing visits whose configuration link was lost from vanishing.
        addIsActiveConfigurationCondition(queryBuilder, preparedStmtList, urlParams.getIncludeDeleted());

        return queryBuilder;
    }

    private void extracted(Long lastChangedSince, List<Object> preparedStmtList, ScheduledVisitSearchCriteria criteria, StringBuilder queryBuilder, long nowMillis, String userUuid, boolean isProjectManager, boolean isSystemCaller) {

        if (!CollectionUtils.isEmpty(criteria.getIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.id IN (").append(createQuery(criteria.getIds())).append(")");
            preparedStmtList.addAll(criteria.getIds());
        }

        if (!CollectionUtils.isEmpty(criteria.getAmcConfigurationIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.amc_configuration_id IN (").append(createQuery(criteria.getAmcConfigurationIds())).append(")");
            preparedStmtList.addAll(criteria.getAmcConfigurationIds());
        }

        if (!CollectionUtils.isEmpty(criteria.getFacilityIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.facility_id IN (").append(createQuery(criteria.getFacilityIds())).append(")");
            preparedStmtList.addAll(criteria.getFacilityIds());
        }

        if (StringUtils.isNotBlank(criteria.getFacilityName())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" LOWER(COALESCE(sv.facility_name, f.facility_name)) LIKE ? ");
            preparedStmtList.add("%" + criteria.getFacilityName().trim().toLowerCase() + "%");
        }

        // Free-text "contains" search over the facility name (same expression as the facilityName
        // filter) and the facility's HFR/NIN ids. The facility join is part of both the fetch and
        // the count query.
        String searchPattern = SearchTextUtil.containsPattern(criteria.getSearchText());
        if (searchPattern != null) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(SearchTextUtil.ilikeAnyClause(SEARCH_TEXT_COLUMNS));
            for (int i = 0; i < SEARCH_TEXT_COLUMNS.length; i++) {
                preparedStmtList.add(searchPattern);
            }
        }

        if (!CollectionUtils.isEmpty(criteria.getProjectsIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.project_id IN (").append(createQuery(criteria.getProjectsIds())).append(")");
            preparedStmtList.addAll(criteria.getProjectsIds());
        }

        // Check if workflowStatuses filter is provided
        if (!CollectionUtils.isEmpty(criteria.getStatuses())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.status IN (");
            String placeholders = criteria.getStatuses().stream().map(ws -> "?").collect(Collectors.joining(", "));
            queryBuilder.append(placeholders).append(") ");
            preparedStmtList.addAll(criteria.getStatuses());
        }

        if (!CollectionUtils.isEmpty(criteria.getVisitNumbers())) {
            List<String> stringList = criteria.getVisitNumbers().stream()
                    .map(String::valueOf)
                    .toList();
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.visit_number IN (").append(createQuery(stringList)).append(")");
            preparedStmtList.addAll(criteria.getVisitNumbers());
        }

        if (criteria.getScheduledDateFrom() != null && criteria.getScheduledDateFrom() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.scheduled_date >= ? ");
            preparedStmtList.add(criteria.getScheduledDateFrom());
        }

        if (criteria.getScheduledDateTo() != null && criteria.getScheduledDateTo() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.scheduled_date <= ? ");
            preparedStmtList.add(criteria.getScheduledDateTo());
        }

        if (criteria.getActualDateFrom() != null && criteria.getActualDateFrom() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.actual_visit_date >= ? ");
            preparedStmtList.add(criteria.getActualDateFrom());
        }

        if (criteria.getActualDateTo() != null && criteria.getActualDateTo() != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sv.actual_visit_date <= ? ");
            preparedStmtList.add(criteria.getActualDateTo());
        }

        if (!CollectionUtils.isEmpty(criteria.getAssignedUsers())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" sva.assigned_user IN (").append(createQuery(criteria.getAssignedUsers())).append(")");
            preparedStmtList.addAll(criteria.getAssignedUsers());
        }

        if (!CollectionUtils.isEmpty(criteria.getVendorIds())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ac.vendor_id IN (").append(createQuery(criteria.getVendorIds())).append(")");
            preparedStmtList.addAll(criteria.getVendorIds());
        }

        // state/district/block filter on facility.boundary_code rather than
        // amc_configuration.geography_details: geography_details is NULL on every amc_configuration
        // created before that column existed, which silently excluded all those legacy rows from any
        // geography search. facility.boundary_code ("India_<State>_<District>_<Block>_<facilityId>")
        // is always populated, and a state/district/block-level boundary code is always an exact
        // prefix of it, so the same prefix-match helper covers all three levels.
        if (!CollectionUtils.isEmpty(criteria.getStates())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getStates());
        }
        if (!CollectionUtils.isEmpty(criteria.getDistricts())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getDistricts());
        }
        if (!CollectionUtils.isEmpty(criteria.getBlocks())) {
            appendBoundaryCodeStartsWithAny(queryBuilder, preparedStmtList, criteria.getBlocks());
        }

        // Delayed/Rejected are mutually-OR'd status filters (a visit is either overdue-but-still-
        // actionable, or terminally rejected, never both) - combined via one parenthesized OR-group,
        // itself ANDed with every other filter category above/below.
        if (Boolean.TRUE.equals(criteria.getDelayed())) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" (");
            boolean firstBranch = true;

            if (Boolean.TRUE.equals(criteria.getDelayed())) {
                // Terminal statuses confirmed as EXPIRED (rejected) and APPROVED (completed) only -
                // every other status (e.g. DRAFT, in-review) remains eligible for "Delayed".
                queryBuilder.append(DELAYED_PREDICATE);
                preparedStmtList.add(nowMillis);
                preparedStmtList.add(nowMillis);
                firstBranch = false;
            }
//            if (Boolean.TRUE.equals(criteria.getRejected())) {
//                if (!firstBranch) queryBuilder.append(" OR ");
//                queryBuilder.append(" sv.status = 'EXPIRED' ");
//            }
            queryBuilder.append(") ");
        }

        if (lastChangedSince != null && lastChangedSince != 0) {
            addClauseIfRequired(preparedStmtList, queryBuilder);
            queryBuilder.append(" ( sv.last_modified_time >= ? )");
            preparedStmtList.add(lastChangedSince);
        }

        // Whose visits the caller sees:
        //  - this service, acting for itself (SystemRequestInfo): every visit - the index sync, reindexing
        //    and the lookups behind visit generation need the whole set, not one person's view of it;
        //  - a project manager: the visits of the projects they are staff on;
        //  - anyone else: the visits assigned to them.
        if (!isSystemCaller) {
            if (StringUtils.isBlank(userUuid)) {
                throw new CustomException(
                        "INVALID_USER",
                        "User UUID is required to search scheduled visits"
                );
            }

            addClauseIfRequired(preparedStmtList, queryBuilder);
            if (isProjectManager) {
                queryBuilder.append(" EXISTS (SELECT 1 FROM project_staff ps WHERE ps.projectid = sv.project_id " +
                        "AND ps.staffid = ? AND (ps.isdeleted IS NULL OR ps.isdeleted = false)) ");
            } else {
                queryBuilder.append(" sva.assigned_user = ? ");
            }
            preparedStmtList.add(userUuid);
        }
    }

    // Builds "(starts_with(f.boundary_code, ?) OR ...)" - one literal-prefix check per selected
    // boundary code, OR'd together, so a multi-select state/district/block filter matches ANY of
    // them. starts_with() is used instead of LIKE because boundary codes are made up of literal
    // underscores as level separators, and LIKE treats a bare '_' as its own single-character
    // wildcard - a naive 'LIKE code || '_%'' would match unrelated strings that merely have some
    // other character where the delimiter should be.
    private void appendBoundaryCodeStartsWithAny(StringBuilder queryBuilder, List<Object> preparedStmtList,
                                                  List<String> boundaryCodes) {
        addClauseIfRequired(preparedStmtList, queryBuilder);
        queryBuilder.append(" (");
        for (int i = 0; i < boundaryCodes.size(); i++) {
            if (i > 0) queryBuilder.append(" OR ");
            queryBuilder.append(" starts_with(f.boundary_code, ?) ");
            preparedStmtList.add(boundaryCodes.get(i) + "_");
        }
        queryBuilder.append(") ");
    }

    private String addPaginationWrapper(String query, List<Object> preparedStmtList, Integer limitParam, Integer offsetParam, String sortDirection) {
        int limit = config.getDefaultLimit();
        int offset = config.getDefaultOffset();
        String direction = "ASC".equalsIgnoreCase(sortDirection) ? "ASC" : "DESC";
        String finalQuery = String.format(paginationWrapper, direction).replace("{}", query);

        if (limitParam != null) {
            if (limitParam <= config.getMaxLimit())
                limit = limitParam;
            else
                limit = config.getMaxLimit();
        }

        if (offsetParam != null)
            offset = offsetParam;

        preparedStmtList.add(offset);
        preparedStmtList.add(limit + offset);


        return finalQuery;
    }

    /* Returns query to get total projects count based on project search params */
    public String getSearchCountQueryString(ScheduledVisitSearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted, List<Object> preparedStatement) {
        ScheduledVisitSearchCriteria criteria = request.getSearchCriteria();
        criteria.setCountQuery(true);
        URLParams urlParams = URLParams.builder().tenantId(tenantId).includeDeleted(includeDeleted).lastChangedSince(lastChangedSince).build();
        return getScheduledVisitSearchQuery(request, urlParams, preparedStatement);
    }

    private String createQuery(Collection<String> ids) {
        StringBuilder builder = new StringBuilder();
        int length = ids.size();
        for (int i = 0; i < length; i++) {
            builder.append(" ? ");
            if (i != length - 1) builder.append(",");
        }
        return builder.toString();
    }


    /**
     * True for this service's own identity, as {@link SystemRequestInfo} builds it: user type SYSTEM
     * and the SYSTEM_USER role. Both are required, so a SYSTEM-typed user without the role, or the
     * role on an ordinary user, is still scoped.
     */
    private static boolean isSystemCaller(User userInfo) {
        return userInfo != null
                && SystemRequestInfo.SYSTEM_USER_TYPE.equalsIgnoreCase(userInfo.getType())
                && userInfo.getRoles() != null
                && userInfo.getRoles().stream().anyMatch(role -> role != null
                        && SystemRequestInfo.SYSTEM_USER_ROLE.equalsIgnoreCase(role.getCode()));
    }
}
