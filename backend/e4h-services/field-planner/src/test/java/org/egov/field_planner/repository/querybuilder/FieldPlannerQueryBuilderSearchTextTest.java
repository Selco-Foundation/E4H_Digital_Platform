package org.egov.field_planner.repository.querybuilder;

import org.egov.common.models.core.URLParams;
import org.egov.field_planner.config.FieldPlannerConfiguration;
import org.egov.field_planner.util.FieldPlannerConstants;
import org.egov.field_planner.web.models.FieldPlanSearchCriteria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class FieldPlannerQueryBuilderSearchTextTest {

    @Mock
    private FieldPlannerConfiguration config;

    private FieldPlannerQueryBuilder queryBuilder;

    @BeforeEach
    void setUp() {
        when(config.getDefaultLimit()).thenReturn(10);
        when(config.getDefaultOffset()).thenReturn(0);
        when(config.getMaxLimit()).thenReturn(100);
        queryBuilder = new FieldPlannerQueryBuilder(config);
    }

    private URLParams urlParams() {
        return URLParams.builder().tenantId("od").includeDeleted(false).limit(10).offset(0).build();
    }

    @Test
    void noSearchText_queryUnchanged() {
        List<Object> params = new ArrayList<>();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder().tenantId("od").build();

        String query = queryBuilder.getFieldPlanSearchQuery(criteria, urlParams(), params);

        assertFalse(query.contains("ILIKE"));
        assertEquals(List.of("od%", FieldPlannerConstants.PLAN_TYPE_FIELD_PLAN, 0, 10), params);
    }

    @Test
    void blankSearchText_ignored() {
        List<Object> params = new ArrayList<>();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder().tenantId("od").searchText("   ").build();

        String query = queryBuilder.getFieldPlanSearchQuery(criteria, urlParams(), params);

        assertFalse(query.contains("ILIKE"));
        assertEquals(4, params.size());
    }

    @Test
    void searchText_addsBracketedClauseAndParam() {
        List<Object> params = new ArrayList<>();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder().tenantId("od").searchText("  Plan ").build();

        String query = queryBuilder.getFieldPlanSearchQuery(criteria, urlParams(), params);

        assertTrue(query.contains("AND ( fp.name ILIKE ? ESCAPE '\\' )"), query);
        assertEquals(List.of("od%", FieldPlannerConstants.PLAN_TYPE_FIELD_PLAN, "%Plan%", 0, 10), params);
    }

    @Test
    void searchText_escapesWildcards() {
        List<Object> params = new ArrayList<>();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder().tenantId("od").searchText("50%_a\\b").build();

        queryBuilder.getFieldPlanSearchQuery(criteria, urlParams(), params);

        assertTrue(params.contains("%50\\%\\_a\\\\b%"), params.toString());
    }

    @Test
    void countQuery_appliesSameClause() {
        List<Object> params = new ArrayList<>();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder()
                .tenantId("od").searchText("plan").isCountQuery(true).build();

        String query = queryBuilder.getFieldPlanSearchQuery(criteria, urlParams(), params);

        assertTrue(query.startsWith("SELECT COUNT(*)"));
        assertTrue(query.contains("( fp.name ILIKE ? ESCAPE '\\' )"), query);
        assertEquals(List.of("od%", FieldPlannerConstants.PLAN_TYPE_FIELD_PLAN, "%plan%"), params);
    }
}
