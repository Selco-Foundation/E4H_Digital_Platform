package org.egov.activity.repository.querybuilder;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.common.models.core.URLParams;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Who the activity-facility search is scoped to.
 *
 * The scope is the only thing standing between a reviewer and every activity facility in the
 * country, so each case below names the behaviour it protects rather than the branch it covers.
 */
class ActivityQueryBuilderTest {

    private static final String SCOPE_CLAUSE = "EXISTS (SELECT 1 FROM activity_facility_users fu";
    private static final String UUID = "caller-uuid";

    private ActivityConfiguration config;

    @BeforeEach
    void setUp() {
        config = new ActivityConfiguration();
        // Needed by the pagination wrapper, not by anything under test here.
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
    }

    private ActivityQueryBuilder builder() {
        return new ActivityQueryBuilder(config);
    }

    private static ActivityFacilitySearchRequest request(String uuid, String... roleCodes) {
        User user = new User();
        user.setUuid(uuid);
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(ActivityFacilitySearchCriteria.builder().tenantId("in").build())
                .build();
    }

    private static URLParams params() {
        return URLParams.builder().limit(10).offset(0).tenantId("in").includeDeleted(false).build();
    }

    private String query(ActivityFacilitySearchRequest request, List<Object> binds) {
        return builder().getActivityFacilitySearchQuery(request, params(), binds);
    }

    @Test
    @DisplayName("a reviewer is scoped to the facilities they are assigned to")
    void reviewerIsScoped() {
        List<Object> binds = new ArrayList<>();
        String sql = query(request(UUID, "INSTALLATION_REPORT_APPROVER_QC_TEAM"), binds);

        assertTrue(sql.contains(SCOPE_CLAUSE), "the reviewer bypass is gone; they scope like field staff");
        assertTrue(sql.contains("fu.isdeleted = false"), "a revoked assignment must not still grant access");
        assertTrue(binds.contains(UUID), "the caller's uuid is the predicate");
    }

    @Test
    @DisplayName("field staff are scoped, as they always were")
    void fieldStaffAreScoped() {
        assertTrue(query(request(UUID, "INSTALLATION_REPORT_PART_A_EDITOR"), new ArrayList<>()).contains(SCOPE_CLAUSE));
    }

    @Test
    @DisplayName("project managers and facility admins keep their bypass - they are not assignment-based")
    void privilegedRolesAreNotScoped() {
        for (String role : new String[]{"PROJECT_MANAGER", "FACILITY_ADMIN"}) {
            List<Object> binds = new ArrayList<>();
            String sql = query(request(UUID, role), binds);
            assertFalse(sql.contains("activity_facility_users fu"),
                    role + " is scoped by jurisdiction later, not by assignment");
        }
    }

    @Test
    @DisplayName("holding a privileged role as well as the reviewer role still bypasses")
    void aPrivilegedReviewerStillBypasses() {
        String sql = query(request(UUID, "INSTALLATION_REPORT_APPROVER_QC_TEAM", "PROJECT_MANAGER"), new ArrayList<>());
        assertFalse(sql.contains("activity_facility_users fu"));
    }

    @Test
    @DisplayName("an unprivileged caller with no uuid is not scoped - documented, and the reason the join had to go")
    void aBlankUuidIsNotScoped() {
        String sql = query(request("", "INSTALLATION_REPORT_PART_B_EDITOR"), new ArrayList<>());

        // Preserves today's predicate semantics. The hazard the EXISTS rewrite removed is worse:
        // the old join was added without this guard, so such a caller got an unfiltered INNER
        // JOIN - every row, once per staffed user.
        assertFalse(sql.contains("activity_facility_users fu"));
    }

    @Test
    @DisplayName("a caller with no roles at all does not blow up")
    void nullRolesAreSurvivable() {
        User user = new User();
        user.setUuid(UUID);
        user.setRoles(null);
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        ActivityFacilitySearchRequest request = ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(ActivityFacilitySearchCriteria.builder().tenantId("in").build())
                .build();

        assertTrue(query(request, new ArrayList<>()).contains(SCOPE_CLAUSE),
                "no roles means no privilege, so the caller is scoped");
    }

    @Test
    @DisplayName("the count query carries the same scope, so totals cannot disagree with rows")
    void theCountQueryIsScopedToo() {
        User user = new User();
        user.setUuid(UUID);
        user.setRoles(List.of(Role.builder().code("INSTALLATION_REPORT_APPROVER_QC_TEAM").build()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder().tenantId("in").build();
        criteria.setCountQuery(true);
        ActivityFacilitySearchRequest request = ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();

        String sql = query(request, new ArrayList<>());

        assertTrue(sql.startsWith("SELECT COUNT(*)"), "still a plain count - EXISTS cannot multiply rows");
        assertTrue(sql.contains(SCOPE_CLAUSE));
    }

    @Test
    @DisplayName("the scope clause joins the WHERE correctly whether or not it is first")
    void clauseAssemblyIsWellFormed() {
        String sql = query(request(UUID, "INSTALLATION_REPORT_PART_B_EDITOR"), new ArrayList<>());

        int whereCount = sql.split(" WHERE ", -1).length - 1;
        assertTrue(whereCount >= 1, "there must be a WHERE");
        assertFalse(sql.contains("AND  AND"), "no doubled conjunction");
        assertFalse(sql.contains("WHERE AND"), "no WHERE immediately followed by AND");
    }

    @Test
    @DisplayName("an internal re-read can opt out of the scope entirely")
    void internalReReadsCanOptOut() {
        List<Object> binds = new ArrayList<>();
        String sql = builder().getActivityFacilitySearchQuery(
                request(UUID, "INSTALLATION_REPORT_APPROVER_QC_TEAM"), params(), binds, false);

        assertFalse(sql.contains("activity_facility_users fu"),
                "fetching a row before acting on it is not a permission check");
        assertFalse(binds.contains(UUID));
    }

    private static final String ROLE_CLAUSE = "EXISTS (SELECT 1 FROM activity_assignments asg";
    private static final String QC = "INSTALLATION_REPORT_APPROVER_QC_TEAM";

    private static ActivityFacilitySearchRequest withAssignedRoles(ActivityFacilitySearchRequest request, String... roles) {
        request.getCriteria().setAssignedRoles(Arrays.asList(roles));
        return request;
    }

    @Test
    @DisplayName("without assignedRoles nothing changes")
    void noAssignedRolesNoRoleClause() {
        assertFalse(query(request(UUID, QC), new ArrayList<>()).contains(ROLE_CLAUSE));
    }

    @Test
    @DisplayName("assignedRoles keeps only facilities whose plan activity assigns the caller that role")
    void assignedRolesNarrowsToTheCallersRole() {
        List<Object> binds = new ArrayList<>();
        String sql = query(withAssignedRoles(request(UUID, QC, "INSTALLATION_REPORT_PART_B_EDITOR"), QC), binds);

        assertTrue(sql.contains(ROLE_CLAUSE));
        assertTrue(sql.contains("asg.field_plan_id = fa.field_plan_id AND asg.activity_id = fa.activity_id"),
                "matched per plan activity, the same key canAct uses");
        assertTrue(sql.contains("COALESCE(asg.isdeleted, false) = false"), "an unassigned reviewer must drop out");
        int uuidAt = binds.lastIndexOf(UUID);
        assertEquals(QC, binds.get(uuidAt + 1), "the role binds straight after the caller's uuid");
    }

    @Test
    @DisplayName("assignedRoles narrows project managers and facility admins too - it is the screen's choice")
    void assignedRolesAppliesToPrivilegedCallers() {
        for (String role : new String[]{"PROJECT_MANAGER", "FACILITY_ADMIN"}) {
            String sql = query(withAssignedRoles(request(UUID, QC, role), QC), new ArrayList<>());
            assertTrue(sql.contains(ROLE_CLAUSE), role + " on the reviewer screen sees only their reviewer rows");
        }
    }

    @Test
    @DisplayName("assignedRoles with no caller uuid matches nothing rather than everything")
    void assignedRolesWithBlankUuidBindsNull() {
        List<Object> binds = new ArrayList<>();
        String sql = query(withAssignedRoles(request("", QC), QC), binds);

        assertTrue(sql.contains(ROLE_CLAUSE));
        assertTrue(binds.contains(null), "asg.assigned_to = NULL is never true");
        assertFalse(binds.contains(""));
    }

    @Test
    @DisplayName("the count query carries assignedRoles as well")
    void assignedRolesOnTheCountQuery() {
        ActivityFacilitySearchRequest request = withAssignedRoles(request(UUID, QC), QC);
        request.getCriteria().setCountQuery(true);
        assertTrue(query(request, new ArrayList<>()).contains(ROLE_CLAUSE));
    }

    private static final String SEARCH_TEXT_CLAUSE = "( fac.facility_name ILIKE ? ESCAPE '\\' OR fac.hfr_id ILIKE ? ESCAPE '\\'"
            + " OR fac.nin_id ILIKE ? ESCAPE '\\' OR ac.name ILIKE ? ESCAPE '\\' )";

    @Test
    @DisplayName("no searchText leaves the query and binds exactly as before")
    void noSearchTextUnchanged() {
        List<Object> without = new ArrayList<>();
        String baseline = query(request(UUID, "PROJECT_MANAGER"), without);

        ActivityFacilitySearchRequest blank = request(UUID, "PROJECT_MANAGER");
        blank.getCriteria().setSearchText("   ");
        List<Object> withBlank = new ArrayList<>();

        assertEquals(baseline, query(blank, withBlank));
        assertEquals(without, withBlank);
        assertFalse(baseline.contains("ILIKE"));
    }

    @Test
    @DisplayName("searchText adds one bracketed OR group with a trimmed contains pattern per column")
    void searchTextAddsContainsClause() {
        ActivityFacilitySearchRequest request = request(UUID, "PROJECT_MANAGER");
        request.getCriteria().setSearchText("  phc ");
        List<Object> binds = new ArrayList<>();
        String sql = query(request, binds);

        assertTrue(sql.contains(SEARCH_TEXT_CLAUSE), sql);
        assertFalse(sql.contains("phc"), "user text is bound, never concatenated");
        assertEquals(4, binds.stream().filter("%phc%"::equals).count());
    }

    @Test
    @DisplayName("searchText escapes LIKE wildcards and applies to the count query too")
    void searchTextEscapedOnCountQuery() {
        ActivityFacilitySearchRequest request = request(UUID, "PROJECT_MANAGER");
        request.getCriteria().setSearchText("50%_a\\b");
        request.getCriteria().setCountQuery(true);
        List<Object> binds = new ArrayList<>();
        String sql = query(request, binds);

        assertTrue(sql.startsWith("SELECT COUNT(*)"));
        assertTrue(sql.contains(SEARCH_TEXT_CLAUSE));
        assertTrue(binds.contains("%50\\%\\_a\\\\b%"));
    }

    @Test
    @DisplayName("the approval window filters on completed_at, never on last_modified_time")
    void approvalWindowFiltersOnCompletedAt() {
        ActivityFacilitySearchRequest request = request(UUID, "EMPLOYEE");
        request.getCriteria().setCompletedFrom(1_000L);
        request.getCriteria().setCompletedTo(2_000L);
        List<Object> binds = new ArrayList<>();

        String sql = query(request, binds);

        assertTrue(sql.contains("fa.completed_at >= ?"));
        assertTrue(sql.contains("fa.completed_at <= ?"));
        assertFalse(sql.contains("fa.last_modified_time >= ?"));
        assertTrue(binds.containsAll(List.of(1_000L, 2_000L)));
        assertTrue(sql.contains(SCOPE_CLAUSE), "the window narrows the caller's scope, it does not replace it");
    }

    @Test
    @DisplayName("an open-ended window only bounds the side that was given")
    void openEndedApprovalWindow() {
        ActivityFacilitySearchRequest request = request(UUID, "EMPLOYEE");
        request.getCriteria().setCompletedFrom(1_000L);
        List<Object> binds = new ArrayList<>();

        String sql = query(request, binds);

        assertTrue(sql.contains("fa.completed_at >= ?"));
        assertFalse(sql.contains("fa.completed_at <= ?"));
    }

    @Test
    @DisplayName("the assignment window filters on created_time, within the caller's scope")
    void assignmentWindowFiltersOnCreatedTime() {
        ActivityFacilitySearchRequest request = request(UUID, "EMPLOYEE");
        request.getCriteria().setAssignedFrom(1_000L);
        request.getCriteria().setAssignedTo(2_000L);
        List<Object> binds = new ArrayList<>();

        String sql = query(request, binds);

        assertTrue(sql.contains("fa.created_time >= ?"));
        assertTrue(sql.contains("fa.created_time <= ?"));
        assertTrue(binds.indexOf(1_000L) >= 0 && binds.indexOf(1_000L) + 1 == binds.indexOf(2_000L));
        assertTrue(sql.contains(SCOPE_CLAUSE));
    }

    @Test
    @DisplayName("assignedFrom alone (last 7 days, last 3 months) leaves the end open")
    void openEndedAssignmentWindow() {
        ActivityFacilitySearchRequest request = request(UUID, "EMPLOYEE");
        request.getCriteria().setAssignedFrom(1_000L);

        String sql = query(request, new ArrayList<>());

        assertTrue(sql.contains("fa.created_time >= ?"));
        assertFalse(sql.contains("fa.created_time <= ?"));
    }

    /* ----------------------------------------------------------------------------------------
     * Sorting (sort_by / sort_direction).
     *
     * The page is cut by the window function's ORDER BY, so the sort key has to reach the SQL:
     * ordering the returned list in Java would only ever sort the page the database already chose.
     * -------------------------------------------------------------------------------------- */

    private static final String FACILITY_NAME_SORT = "LOWER(fac_facilityName)";
    private static final String DISTRICT_SORT = "LOWER(split_part(fac_boundaryCode, '_', 3))";

    /** The caller's page is ranked by this expression; everything after ORDER BY up to "offset_". */
    private static String orderBy(String sql) {
        int from = sql.indexOf("ORDER BY ");
        int to = sql.indexOf(") offset_", from);
        assertTrue(from >= 0 && to > from, "no pagination ORDER BY in: " + sql);
        return sql.substring(from + "ORDER BY ".length(), to);
    }

    private String sortedBy(String sortBy, String direction) {
        ActivityFacilitySearchRequest request = request(UUID, "EMPLOYEE");
        request.getCriteria().setSortBy(sortBy);
        request.getCriteria().setSortDirection(direction);
        return query(request, new ArrayList<>());
    }

    @Test
    @DisplayName("without sort_by the page keeps ordering by last modified time, newest first")
    void defaultsToLastModifiedDesc() {
        String sql = query(request(UUID, "EMPLOYEE"), new ArrayList<>());

        assertEquals("fa_lastModifiedTime DESC NULLS LAST, fa_facilityactivityid", orderBy(sql));
    }

    @Test
    @DisplayName("sort_by facilityName orders on the joined facility name, case-insensitively")
    void sortsByFacilityName() {
        String sql = sortedBy("facilityName", "ASC");

        assertEquals(FACILITY_NAME_SORT + " ASC NULLS LAST, fa_facilityactivityid", orderBy(sql));
    }

    @Test
    @DisplayName("sort_by districtName orders on the district segment of the facility boundary code")
    void sortsByDistrictName() {
        String sql = sortedBy("districtName", "ASC");

        assertEquals(DISTRICT_SORT + " ASC NULLS LAST, fa_facilityactivityid", orderBy(sql));
    }

    @Test
    @DisplayName("a sort key is only ever looked up, never interpolated into the SQL")
    void unknownSortKeyFallsBackToTheDefault() {
        String injected = "fa_lastModifiedTime; DROP TABLE facility_activities--";

        String sql = sortedBy(injected, "ASC");

        assertFalse(sql.contains("DROP TABLE"), "sort_by reached the SQL verbatim");
        assertEquals("fa_lastModifiedTime ASC NULLS LAST, fa_facilityactivityid", orderBy(sql));
    }

    @Test
    @DisplayName("a blank or missing sort key falls back to the default rather than failing")
    void blankSortKeyFallsBackToTheDefault() {
        assertEquals("fa_lastModifiedTime DESC NULLS LAST, fa_facilityactivityid", orderBy(sortedBy(null, null)));
        assertEquals("fa_lastModifiedTime DESC NULLS LAST, fa_facilityactivityid", orderBy(sortedBy("  ", null)));
    }

    @Test
    @DisplayName("an unrecognised direction falls back to DESC, as before")
    void unknownDirectionFallsBackToDesc() {
        String sql = sortedBy("facilityName", "sideways");

        assertEquals(FACILITY_NAME_SORT + " DESC NULLS LAST, fa_facilityactivityid", orderBy(sql));
    }

    @Test
    @DisplayName("paging stays stable on a sort key that ties: unique tie-breaker, one row per rank")
    void pagingStaysStableOnTiedNames() {
        String sql = sortedBy("facilityName", "ASC");

        // Two facilities sharing a name must not share an offset_, or the page window skips or
        // repeats them - which DENSE_RANK, unlike ROW_NUMBER, would do.
        assertTrue(sql.contains("ROW_NUMBER() OVER"), "DENSE_RANK ties rows together across pages");
        assertFalse(sql.contains("DENSE_RANK"));
        assertTrue(orderBy(sql).endsWith(", fa_facilityactivityid"), "the ordering is no longer total");
    }

    @Test
    @DisplayName("facilities with no name or no boundary code sort last, not first")
    void missingValuesSortLast() {
        assertTrue(orderBy(sortedBy("facilityName", "DESC")).contains("NULLS LAST"));
        assertTrue(orderBy(sortedBy("districtName", "DESC")).contains("NULLS LAST"));
    }

    @Test
    @DisplayName("sorting does not widen the caller's scope")
    void sortingKeepsTheScope() {
        assertTrue(sortedBy("facilityName", "ASC").contains(SCOPE_CLAUSE));
    }
}
