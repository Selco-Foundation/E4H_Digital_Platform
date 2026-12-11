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
 * The Home screen summary counts the same rows /_search returns: same filters, same assignment
 * scope, grouped once by status and plan instead of paginated.
 */
class ActivitySummaryQueryBuilderTest {

    private static final String SCOPE_CLAUSE = "EXISTS (SELECT 1 FROM activity_facility_users fu";
    private static final String UUID = "caller-uuid";

    private ActivityQueryBuilder builder;

    @BeforeEach
    void setUp() {
        ActivityConfiguration config = new ActivityConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
        builder = new ActivityQueryBuilder(config);
    }

    private static ActivityFacilitySearchRequest request(ActivityFacilitySearchCriteria criteria, String uuid, String... roleCodes) {
        User user = new User();
        user.setUuid(uuid);
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityFacilitySearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
    }

    private static ActivityFacilitySearchCriteria tenantOnly() {
        return ActivityFacilitySearchCriteria.builder().tenantId("in").build();
    }

    private String summary(ActivityFacilitySearchRequest request, List<Object> binds) {
        return builder.getActivityFacilityStatusSummaryQuery(request, URLParams.builder().includeDeleted(false).build(), binds);
    }

    @Test
    @DisplayName("one GROUP BY over status and plan, no pagination")
    void groupsByStatusAndPlan() {
        List<Object> binds = new ArrayList<>();
        String sql = summary(request(tenantOnly(), UUID, "INSTALLATION_REPORT_PART_A_EDITOR"), binds);

        assertTrue(sql.startsWith("SELECT fa.status AS status, fa.field_plan_id AS field_plan_id, COUNT(*) AS occurrences"));
        assertTrue(sql.trim().endsWith("GROUP BY fa.status, fa.field_plan_id"));
        assertFalse(sql.contains("DENSE_RANK"));
        assertTrue(sql.contains("fa.isdeleted = false"));
        assertEquals(sql.chars().filter(c -> c == '?').count(), binds.size());
    }

    @Test
    @DisplayName("field staff and supervisors are held to their own assignments, as in /_search")
    void scopedLikeTheSearch() {
        List<Object> binds = new ArrayList<>();
        String sql = summary(request(tenantOnly(), UUID, "INSTALLATION_REPORT_PART_B_EDITOR"), binds);

        assertTrue(sql.contains(SCOPE_CLAUSE));
        assertEquals(List.of("in%", UUID), binds);
    }

    @Test
    @DisplayName("a project manager is not scoped, as in /_search")
    void projectManagerUnscoped() {
        List<Object> binds = new ArrayList<>();
        String sql = summary(request(tenantOnly(), UUID, "PROJECT_MANAGER"), binds);

        assertFalse(sql.contains(SCOPE_CLAUSE));
        assertFalse(binds.contains(UUID));
    }

    @Test
    @DisplayName("the WHERE clause is the very one the search count builds")
    void sameWhereClauseAsSearchCount() {
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").fieldPlanId(List.of("fp-1")).boundaryCodes(List.of("India_Karnataka")).build();

        List<Object> summaryBinds = new ArrayList<>();
        String summarySql = summary(request(criteria, UUID, "INSTALLATION_REPORT_PART_A_EDITOR"), summaryBinds);

        List<Object> countBinds = new ArrayList<>();
        String countSql = builder.getSearchCountQueryString(request(criteria, UUID, "INSTALLATION_REPORT_PART_A_EDITOR"),
                "in", null, false, countBinds);

        String summaryWhere = summarySql.substring(summarySql.indexOf(" WHERE "), summarySql.indexOf(" GROUP BY"));
        String countWhere = countSql.substring(countSql.indexOf(" WHERE "));
        assertEquals(countWhere, summaryWhere);
        assertEquals(countBinds, summaryBinds);
    }
}
