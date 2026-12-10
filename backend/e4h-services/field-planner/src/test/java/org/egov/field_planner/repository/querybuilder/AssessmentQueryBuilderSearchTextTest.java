package org.egov.field_planner.repository.querybuilder;

import org.egov.field_planner.util.AssessmentConstants;
import org.egov.field_planner.util.SearchTextUtil;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AssessmentQueryBuilderSearchTextTest {

    private final AssessmentQueryBuilder queryBuilder = new AssessmentQueryBuilder();

    @Test
    void planSearch_noSearchText_matchesLegacySignature() {
        List<Object> legacyParams = new ArrayList<>();
        String legacy = queryBuilder.getAssessmentPlanSearchQuery(legacyParams, "od.cuttack", "p1", null);
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getAssessmentPlanSearchQuery(params, "od.cuttack", "p1", null, null);

        assertEquals(legacy, query);
        assertEquals(legacyParams, params);
        assertFalse(query.contains("ILIKE"));
        assertEquals(List.of("od.cuttack", "p1"), params);
    }

    @Test
    void planSearch_searchText_addsClauseAndParam() {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getAssessmentPlanSearchQuery(params, "od", null, null, " Asm ");

        assertTrue(query.contains(" AND ( fp.name ILIKE ? ESCAPE '\\' ) "), query);
        assertTrue(query.indexOf("ILIKE") < query.indexOf("ORDER BY"));
        assertEquals(List.of("od%", "%Asm%"), params);
    }

    @Test
    void planCount_searchText_sameClauseAsSearch() {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getAssessmentPlanCountQuery(params, "od", null, null, "asm");

        assertTrue(query.startsWith("SELECT COUNT(*)"));
        assertTrue(query.contains(" AND ( fp.name ILIKE ? ESCAPE '\\' ) "), query);
        assertEquals(List.of("od%", "%asm%"), params);
    }

    @Test
    void planCount_blankSearchText_unchanged() {
        List<Object> legacyParams = new ArrayList<>();
        String legacy = queryBuilder.getAssessmentPlanCountQuery(legacyParams, "od", null, null, null);
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getAssessmentPlanCountQuery(params, "od", null, null, "  ");

        assertEquals(legacy, query);
        assertEquals(legacyParams, params);
    }

    @Test
    void planFacilitySearch_noSearchText_addsNoClause() {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getPlanFacilitySearchQuery(params, "plan-1", null, null);
        List<Object> blankParams = new ArrayList<>();
        String blank = queryBuilder.getPlanFacilitySearchQuery(blankParams, "plan-1", null, "  ");

        assertEquals(query, blank);
        assertEquals(params, blankParams);
        assertFalse(query.contains("ILIKE"));
        assertEquals(List.of(AssessmentConstants.ACTIVITY_CODE_ASSESSMENT, "plan-1"), params);
    }

    @Test
    void planFacilitySearchAndCount_searchText_addFacilityNameClause() {
        String expected = " AND ( fa.additional_details ->> 'facilityName' ILIKE ? ESCAPE '\\' ) ";

        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getPlanFacilitySearchQuery(params, "plan-1", null, "phc");
        assertTrue(query.contains(expected), query);
        assertTrue(query.indexOf("ILIKE") < query.indexOf("ORDER BY"));
        assertEquals(List.of(AssessmentConstants.ACTIVITY_CODE_ASSESSMENT, "plan-1", "%phc%"), params);

        List<Object> countParams = new ArrayList<>();
        String count = queryBuilder.getPlanFacilityCountQuery(countParams, "plan-1", null, "phc");
        assertTrue(count.contains(expected), count);
        assertEquals(List.of(AssessmentConstants.ACTIVITY_CODE_ASSESSMENT, "plan-1", "%phc%"), countParams);
    }

    @Test
    void searchText_wildcardsEscaped() {
        List<Object> params = new ArrayList<>();
        queryBuilder.getPlanFacilitySearchQuery(params, "plan-1", null, "100%_x\\y");

        assertEquals("%100\\%\\_x\\\\y%", params.get(params.size() - 1));
    }

    @Test
    void searchTextUtil_helpers() {
        assertNull(SearchTextUtil.containsPattern(null));
        assertNull(SearchTextUtil.containsPattern("  "));
        assertEquals("a\\\\b\\%c\\_d", SearchTextUtil.escapeLike("a\\b%c_d"));
        assertEquals(" ( a ILIKE ? ESCAPE '\\' OR b ILIKE ? ESCAPE '\\' ) ",
                SearchTextUtil.ilikeAnyClause(List.of("a", "b")));

        StringBuilder query = new StringBuilder();
        List<Object> params = new ArrayList<>();
        assertTrue(SearchTextUtil.appendSearchTextClause("x", List.of("a", "b"), query, params));
        assertEquals(List.of("%x%", "%x%"), params);
    }
}
