package org.egov.amc.repository.querybuilder;

import org.egov.amc.config.AMCServiceConfiguration;
import org.egov.amc.util.SystemRequestInfo;
import org.egov.amc.web.models.AmcConfigurationSearchCriteria;
import org.egov.amc.web.models.AmcPlanSearchCriteria;
import org.egov.amc.web.models.AssetAmcSearchCriteria;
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
import java.util.Collections;
import java.util.List;
import java.util.function.BiFunction;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The optional free-text {@code searchText} filter on the AMC _search APIs: absent, the query is
 * exactly what it was; present, one bracketed OR group of ILIKE ... ESCAPE checks is added, with the
 * (escaped) text bound once per column - never concatenated into the SQL.
 */
class SearchTextQueryBuilderTest {

    private AMCServiceConfiguration config;

    @BeforeEach
    void setUp() {
        config = new AMCServiceConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
    }

    private static URLParams params() {
        return URLParams.builder().limit(10).offset(0).tenantId("in").includeDeleted(false).build();
    }

    private static String expectedClause(String... columns) {
        List<String> parts = new ArrayList<>();
        for (String column : columns) {
            parts.add(column + " ILIKE ? ESCAPE '\\'");
        }
        return "( " + String.join(" OR ", parts) + " )";
    }

    private static long count(List<Object> binds, Object value) {
        return binds.stream().filter(value::equals).count();
    }

    /** Runs the shared assertions for one builder, given a function from searchText to (sql, binds). */
    private static void assertSearchText(BiFunction<String, List<Object>, String> build, String[] columns) {
        // absent / blank -> unchanged
        List<Object> baseBinds = new ArrayList<>();
        String base = build.apply(null, baseBinds);
        List<Object> blankBinds = new ArrayList<>();
        String blank = build.apply("   ", blankBinds);
        assertEquals(base, blank);
        assertEquals(baseBinds, blankBinds);
        assertFalse(base.contains("ILIKE"));

        // present -> clause + one bound param per column
        List<Object> binds = new ArrayList<>();
        String sql = build.apply("  Phc ", binds);
        assertTrue(sql.contains(expectedClause(columns)),
                () -> "missing clause in: " + sql);
        assertFalse(sql.contains("Phc"), "user text must not be in the SQL");
        assertEquals(columns.length, count(binds, "%Phc%"));
        assertEquals(baseBinds.size() + columns.length, binds.size());

        // wildcards escaped
        List<Object> escBinds = new ArrayList<>();
        build.apply("50%_a", escBinds);
        assertEquals(columns.length, count(escBinds, "%50\\%\\_a%"));
    }

    @Test
    @DisplayName("AMC configuration search: facility name, project name, project number")
    void amcConfiguration() {
        AmcConfigurationQueryBuilder builder = new AmcConfigurationQueryBuilder(config);
        String[] cols = {"f.facility_name", "p.name", "p.projectnumber"};
        assertEquals(List.of(cols), List.of(AmcConfigurationQueryBuilder.SEARCH_TEXT_COLUMNS));
        assertSearchText((text, binds) -> builder.getAmcConfigurationSearchQuery(
                AmcConfigurationSearchCriteria.builder().tenantId("in").searchText(text).build(), params(), binds), cols);
        // count query gets the same filter
        assertSearchText((text, binds) -> builder.getAmcConfigurationSearchQuery(
                AmcConfigurationSearchCriteria.builder().tenantId("in").searchText(text).isCountQuery(true).build(), params(), binds), cols);
    }

    @Test
    @DisplayName("AMC plan search: plan name")
    void amcPlan() {
        AmcPlanQueryBuilder builder = new AmcPlanQueryBuilder(config);
        String[] cols = {"ap.name"};
        assertEquals(List.of(cols), List.of(AmcPlanQueryBuilder.SEARCH_TEXT_COLUMNS));
        assertSearchText((text, binds) -> builder.getAmcPlanSearchQuery(
                AmcPlanSearchCriteria.builder().tenantId("in").searchText(text).build(), params(), binds), cols);
        assertSearchText((text, binds) -> builder.getAmcPlanSearchQuery(
                AmcPlanSearchCriteria.builder().tenantId("in").searchText(text).isCountQuery(true).build(), params(), binds), cols);
    }

    @Test
    @DisplayName("AMC plan search: with no tenant or other filter the clause opens the WHERE")
    void amcPlanSearchTextAlone() {
        AmcPlanQueryBuilder builder = new AmcPlanQueryBuilder(config);
        List<Object> binds = new ArrayList<>();
        String sql = builder.getAmcPlanSearchQuery(AmcPlanSearchCriteria.builder().searchText("x").isCountQuery(true).build(),
                URLParams.builder().includeDeleted(true).build(), binds);
        assertTrue(sql.contains("FROM amc_plans AS ap  WHERE  ( ap.name ILIKE ? ESCAPE '\\' )"), sql);
        assertEquals(Collections.singletonList("%x%"), binds);
    }

    @Test
    @DisplayName("asset AMC search: asset id and serial number")
    void assetAmc() {
        AssetAmcQueryBuilder builder = new AssetAmcQueryBuilder(config);
        String[] cols = {"aa.asset_id", "a.serial_number"};
        assertEquals(List.of(cols), List.of(AssetAmcQueryBuilder.SEARCH_TEXT_COLUMNS));
        assertSearchText((text, binds) -> builder.getAssetAmcSearchQuery(
                AssetAmcSearchCriteria.builder().tenantId("in").searchText(text).build(), params(), binds), cols);
        assertSearchText((text, binds) -> builder.getAssetAmcSearchQuery(
                AssetAmcSearchCriteria.builder().tenantId("in").searchText(text).isCountQuery(true).build(), params(), binds), cols);
    }

    private static RequestInfo systemCaller() {
        User user = new User();
        user.setUuid("system-uuid");
        user.setType(SystemRequestInfo.SYSTEM_USER_TYPE);
        user.setRoles(List.of(Role.builder().code(SystemRequestInfo.SYSTEM_USER_ROLE).build()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return requestInfo;
    }

    private static ScheduledVisitSearchRequest visitRequest(String text, boolean count) {
        return ScheduledVisitSearchRequest.builder()
                .RequestInfo(systemCaller())
                .searchCriteria(ScheduledVisitSearchCriteria.builder().tenantId("in").searchText(text).isCountQuery(count).build())
                .build();
    }

    @Test
    @DisplayName("scheduled visit search: facility name (sv/f coalesced), HFR id, NIN id")
    void scheduledVisit() {
        ScheduledVisitQueryBuilder builder = new ScheduledVisitQueryBuilder(config);
        String[] cols = {"COALESCE(sv.facility_name, f.facility_name)", "f.hfr_id", "f.nin_id"};
        assertEquals(List.of(cols), List.of(ScheduledVisitQueryBuilder.SEARCH_TEXT_COLUMNS));
        assertSearchText((text, binds) -> builder.getScheduledVisitSearchQuery(visitRequest(text, false), params(), binds), cols);
        assertSearchText((text, binds) -> builder.getScheduledVisitSearchQuery(visitRequest(text, true), params(), binds), cols);
    }

    @Test
    @DisplayName("scheduled visit search: the existing facilityName filter is unchanged alongside searchText")
    void scheduledVisitFacilityNameFilterUnchanged() {
        ScheduledVisitQueryBuilder builder = new ScheduledVisitQueryBuilder(config);
        ScheduledVisitSearchRequest request = visitRequest("abc", true);
        request.getSearchCriteria().setFacilityName("Phc");
        List<Object> binds = new ArrayList<>();
        String sql = builder.getScheduledVisitSearchQuery(request, params(), binds);
        assertTrue(sql.contains("LOWER(COALESCE(sv.facility_name, f.facility_name)) LIKE ?"));
        assertTrue(binds.contains("%phc%"));
        assertEquals(3, count(binds, "%abc%"));
    }
}
