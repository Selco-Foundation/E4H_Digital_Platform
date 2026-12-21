package org.egov.im.repository.rowmapper;

import org.egov.im.config.IMConfiguration;
import org.egov.im.web.models.RequestSearchCriteria;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.lenient;

/** The complaint list search box: one text over complaint number, comments and facility name. */
@ExtendWith(MockitoExtension.class)
class IMQueryBuilderSearchTextTest {

    private static final String GROUP = " ( ser.incidentid ILIKE ? ESCAPE '\\' OR ser.comments ILIKE ? ESCAPE '\\'"
            + " OR EXISTS (SELECT 1 FROM {schema}.facility fac WHERE fac.id = ser.facilityid"
            + " AND fac.facility_name ILIKE ? ESCAPE '\\') ) ";

    @Mock private IMConfiguration config;

    private IMQueryBuilder queryBuilder;

    @BeforeEach
    void setUp() {
        lenient().when(config.getStateLevelTenantIdLength()).thenReturn(1);
        queryBuilder = new IMQueryBuilder(config);
    }

    private static RequestSearchCriteria.RequestSearchCriteriaBuilder base() {
        return RequestSearchCriteria.builder().tenantId("in.facility1")
                .applicationStatus(Set.of("PENDINGFORASSIGNMENT")).limit(10).offset(0);
    }

    @Test
    void noSearchTextLeavesTheQueryAndParamsUnchanged() {
        List<Object> withoutParams = new ArrayList<>();
        String without = queryBuilder.getPGRSearchQuery(base().build(), withoutParams);
        List<Object> blankParams = new ArrayList<>();
        String blank = queryBuilder.getPGRSearchQuery(base().searchText("   ").build(), blankParams);

        assertFalse(without.contains("ILIKE"));
        assertEquals(without, blank);
        assertEquals(withoutParams, blankParams);
        assertEquals(List.of("in.facility1", "PENDINGFORASSIGNMENT", 0, 10), withoutParams);
    }

    @Test
    void searchTextAddsOneBracketedOrGroupWithOneParamPerColumn() {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getPGRSearchQuery(base().searchText("  PHC  ").build(), params);

        assertTrue(query.contains(" AND" + GROUP), query);
        assertTrue(query.indexOf(GROUP) < query.indexOf("ORDER BY"));
        assertEquals(List.of("in.facility1", "PENDINGFORASSIGNMENT", "%PHC%", "%PHC%", "%PHC%", 0, 10), params);
    }

    @Test
    void searchTextAloneStartsTheWhereClause() {
        List<Object> params = new ArrayList<>();
        String query = queryBuilder.getPGRSearchQuery(
                RequestSearchCriteria.builder().searchText("abc").limit(10).offset(0).build(), params);

        assertTrue(query.contains(" WHERE " + GROUP), query);
        assertEquals(List.of("%abc%", "%abc%", "%abc%", 0, 10), params);
    }

    @Test
    void wildcardsAndBackslashAreMatchedLiterally() {
        List<Object> params = new ArrayList<>();
        queryBuilder.getPGRSearchQuery(base().searchText("50%_a\\b").build(), params);

        assertEquals("%50\\%\\_a\\\\b%", params.get(2));
        assertEquals("a\\\\b\\%\\_", IMQueryBuilder.escapeLike("a\\b%_"));
    }

    @Test
    void countQueryCarriesTheSameCondition() {
        List<Object> params = new ArrayList<>();
        String count = queryBuilder.getCountQuery(base().searchText("KA-").build(), params);

        assertTrue(count.startsWith("select count(*) from ("));
        assertTrue(count.contains(GROUP));
        assertEquals(List.of("in.facility1", "PENDINGFORASSIGNMENT", "%KA-%", "%KA-%", "%KA-%", 0, 10), params);
    }
}
