package org.egov.amc.repository.querybuilder;

import org.egov.amc.config.AMCServiceConfiguration;
import org.egov.amc.web.models.ScheduledVisitSearchCriteria;
import org.egov.amc.web.models.ScheduledVisitSearchRequest;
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

import static org.junit.jupiter.api.Assertions.*;

/**
 * The AMC Home summary counts the visits /_search returns, per status, with the delayed ones
 * judged by the very predicate the search's delayed=true filter uses.
 */
class ScheduledVisitSummaryQueryBuilderTest {

    private static final String UUID = "caller-uuid";
    private static final long NOW = 1_700_000_000_000L;

    private ScheduledVisitQueryBuilder builder;

    @BeforeEach
    void setUp() {
        AMCServiceConfiguration config = new AMCServiceConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
        builder = new ScheduledVisitQueryBuilder(config);
    }

    private static ScheduledVisitSearchRequest request(ScheduledVisitSearchCriteria criteria, String... roleCodes) {
        User user = new User();
        user.setUuid(UUID);
        user.setType("EMPLOYEE");
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ScheduledVisitSearchRequest.builder().RequestInfo(requestInfo).searchCriteria(criteria).build();
    }

    private String summary(ScheduledVisitSearchRequest request, List<Object> binds) {
        return builder.getScheduledVisitStatusSummaryQuery(request, URLParams.builder().includeDeleted(false).build(), binds, NOW);
    }

    @Test
    @DisplayName("one GROUP BY status, distinct visits, delayed counted with the search's predicate")
    void groupsByStatusWithDelayed() {
        List<Object> binds = new ArrayList<>();
        String sql = summary(request(ScheduledVisitSearchCriteria.builder().tenantId("in").build(), "AMC_FIELD_STAFF"), binds);

        assertTrue(sql.startsWith("SELECT sv.status AS status, COUNT(DISTINCT sv.id) AS occurrences"));
        assertTrue(sql.contains("COUNT(DISTINCT sv.id) FILTER (WHERE" + ScheduledVisitQueryBuilder.DELAYED_PREDICATE + ") AS delayed"));
        assertTrue(sql.trim().endsWith("GROUP BY sv.status"));
        assertFalse(sql.contains("DENSE_RANK"));
        assertEquals(sql.chars().filter(c -> c == '?').count(), binds.size());
    }

    @Test
    @DisplayName("the FILTER's two now-binds come first, then the search's own binds")
    void bindOrder() {
        List<Object> binds = new ArrayList<>();
        summary(request(ScheduledVisitSearchCriteria.builder().tenantId("in").build(), "AMC_FIELD_STAFF"), binds);

        assertEquals(List.of(NOW, NOW, "in%", UUID), binds);
    }

    @Test
    @DisplayName("scoped like the search: assignee for field staff, project staff for a project manager")
    void scopedLikeTheSearch() {
        List<Object> staffBinds = new ArrayList<>();
        String staffSql = summary(request(ScheduledVisitSearchCriteria.builder().tenantId("in").build(), "AMC_FIELD_STAFF"), staffBinds);
        assertTrue(staffSql.contains("sva.assigned_user = ?"));

        List<Object> pmBinds = new ArrayList<>();
        String pmSql = summary(request(ScheduledVisitSearchCriteria.builder().tenantId("in").build(), "PROJECT_MANAGER"), pmBinds);
        assertTrue(pmSql.contains("EXISTS (SELECT 1 FROM project_staff ps WHERE ps.projectid = sv.project_id"));
        assertTrue(pmBinds.contains(UUID));
    }

    @Test
    @DisplayName("the WHERE clause is the very one the search count builds")
    void sameWhereClauseAsSearchCount() {
        ScheduledVisitSearchCriteria criteria = ScheduledVisitSearchCriteria.builder()
                .tenantId("in").projectsIds(List.of("p-1")).districts(List.of("India_Karnataka_Tumkur")).build();

        List<Object> summaryBinds = new ArrayList<>();
        String summarySql = summary(request(criteria, "AMC_FIELD_STAFF"), summaryBinds);

        List<Object> countBinds = new ArrayList<>();
        String countSql = builder.getSearchCountQueryString(request(criteria, "AMC_FIELD_STAFF"), "in", null, false, countBinds);

        String summaryWhere = summarySql.substring(summarySql.indexOf(" WHERE "), summarySql.indexOf(" GROUP BY"));
        String countWhere = countSql.substring(countSql.indexOf(" WHERE "));
        assertEquals(countWhere, summaryWhere);
        assertEquals(countBinds, summaryBinds.subList(2, summaryBinds.size()));
    }

    @Test
    @DisplayName("the search's delayed=true filter still uses the shared predicate")
    void searchDelayedFilterUnchanged() {
        List<Object> binds = new ArrayList<>();
        String sql = builder.getScheduledVisitSearchQuery(
                request(ScheduledVisitSearchCriteria.builder().tenantId("in").delayed(true).build(), "AMC_FIELD_STAFF"),
                URLParams.builder().limit(10).offset(0).includeDeleted(false).build(), binds);

        assertTrue(sql.contains(ScheduledVisitQueryBuilder.DELAYED_PREDICATE));
    }
}
