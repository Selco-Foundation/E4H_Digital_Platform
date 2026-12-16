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

/** /_filter-options reads the rows /_search returns; /_search gains the projectIds and systemTypes filters. */
class ActivityFilterOptionsQueryBuilderTest {

    private static final String SCOPE_CLAUSE = "EXISTS (SELECT 1 FROM activity_facility_users fu";
    private static final String UUID = "caller-uuid";
    private static final URLParams URL_PARAMS = URLParams.builder().includeDeleted(false).build();

    private ActivityQueryBuilder builder;

    @BeforeEach
    void setUp() {
        ActivityConfiguration config = new ActivityConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
        builder = new ActivityQueryBuilder(config);
    }

    private static ActivityFacilitySearchRequest request(ActivityFacilitySearchCriteria criteria, String... roleCodes) {
        User user = new User();
        user.setUuid(UUID);
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityFacilitySearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
    }

    private static long placeholders(String sql) {
        return sql.chars().filter(c -> c == '?').count();
    }

    @Test
    @DisplayName("filter options: distinct plan, boundary and system type, scoped like /_search, no pagination")
    void filterOptionsQuery() {
        List<Object> binds = new ArrayList<>();
        String sql = builder.getActivityFacilityFilterOptionsQuery(
                request(ActivityFacilitySearchCriteria.builder().tenantId("in").build(), "INSTALLATION_REPORT_PART_A_EDITOR"),
                URL_PARAMS, binds);

        assertTrue(sql.startsWith("SELECT fa.field_plan_id AS field_plan_id, fac.boundary_code AS boundary_code, "
                + "(fa.additional_details::jsonb ->> 'systemType') AS system_type"));
        assertTrue(sql.trim().endsWith("GROUP BY fa.field_plan_id, fac.boundary_code, (fa.additional_details::jsonb ->> 'systemType')"));
        assertTrue(sql.contains(SCOPE_CLAUSE));
        assertFalse(sql.contains("DENSE_RANK"));
        assertEquals(List.of("in%", UUID), binds);
        assertEquals(placeholders(sql), binds.size());
    }

    @Test
    @DisplayName("a project manager's options are not limited to assignments")
    void projectManagerUnscoped() {
        List<Object> binds = new ArrayList<>();
        String sql = builder.getActivityFacilityFilterOptionsQuery(
                request(ActivityFacilitySearchCriteria.builder().tenantId("in").build(), "PROJECT_MANAGER"),
                URL_PARAMS, binds);

        assertFalse(sql.contains(SCOPE_CLAUSE));
    }

    @Test
    @DisplayName("systemTypes filters on additionalDetails.systemType")
    void systemTypesFilter() {
        List<Object> binds = new ArrayList<>();
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").systemTypes(List.of("SOLAR_5KW", "SOLAR_10KW")).build();
        String sql = builder.getActivityFacilitySearchQuery(request(criteria, "INSTALLATION_REPORT_PART_A_EDITOR"), URL_PARAMS, binds);

        assertTrue(sql.contains("(fa.additional_details::jsonb ->> 'systemType') IN ("));
        assertTrue(binds.containsAll(List.of("SOLAR_5KW", "SOLAR_10KW")));
        assertEquals(placeholders(sql), binds.size());
    }

    @Test
    @DisplayName("projectIds is never bound itself: only the resolved fieldPlanId is")
    void projectIdsNotReadByQuery() {
        List<Object> binds = new ArrayList<>();
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").projectIds(List.of("P-1")).fieldPlanId(List.of("FP-1")).build();
        String sql = builder.getActivityFacilitySearchQuery(request(criteria, "PROJECT_MANAGER"), URL_PARAMS, binds);

        assertTrue(sql.contains("fa.field_plan_id IN ("));
        assertTrue(binds.contains("FP-1"));
        assertFalse(binds.contains("P-1"));
    }

    @Test
    @DisplayName("projects without any installation plan match nothing")
    void noProjectMatch() {
        List<Object> binds = new ArrayList<>();
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").projectIds(List.of("P-1")).noProjectMatch(true).isCountQuery(true).build();
        String sql = builder.getActivityFacilitySearchQuery(request(criteria, "PROJECT_MANAGER"), URL_PARAMS, binds);

        assertTrue(sql.contains(" 1 = 0 "));
        assertEquals(placeholders(sql), binds.size());
    }
}
