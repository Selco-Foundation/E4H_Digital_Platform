package org.egov.activity.repository.querybuilder;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.BomSearchCriteria;
import org.egov.common.models.core.URLParams;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The optional free-text search on the BOM search.
 */
class BomQueryBuilderTest {

    private static final String SEARCH_TEXT_CLAUSE = "( bom.name ILIKE ? ESCAPE '\\' )";

    private BomQueryBuilder builder;

    @BeforeEach
    void setUp() {
        ActivityConfiguration config = new ActivityConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
        builder = new BomQueryBuilder(config);
    }

    private static BomSearchCriteria criteria(String searchText) {
        return BomSearchCriteria.builder().tenantId("in").facilityId(List.of("fac-1"))
                .name(List.of("INSTALLATION_REPORT_BOM")).searchText(searchText).build();
    }

    private String query(BomSearchCriteria criteria, List<Object> binds) {
        URLParams params = URLParams.builder().limit(10).offset(0).tenantId("in").includeDeleted(false).build();
        return builder.getBOMSearchQuery(criteria, params, binds);
    }

    @Test
    @DisplayName("no searchText leaves the query and binds exactly as before, exact name filter included")
    void noSearchTextUnchanged() {
        List<Object> without = new ArrayList<>();
        String baseline = query(criteria(null), without);
        List<Object> withBlank = new ArrayList<>();

        assertEquals(baseline, query(criteria("  "), withBlank));
        assertEquals(without, withBlank);
        assertTrue(baseline.contains("bom.name IN ("));
        assertFalse(baseline.contains("ILIKE"));
    }

    @Test
    @DisplayName("searchText adds a bracketed contains clause on the name, ANDed with the other filters")
    void searchTextAddsContainsClause() {
        List<Object> binds = new ArrayList<>();
        String sql = query(criteria(" report "), binds);

        assertTrue(sql.contains("bom.name IN ("), "the exact name filter is untouched");
        assertTrue(sql.contains(" AND " + SEARCH_TEXT_CLAUSE) || sql.contains(" AND" + SEARCH_TEXT_CLAUSE), sql);
        assertFalse(sql.contains("report "), "user text is bound, never concatenated");
        assertEquals(1, binds.stream().filter("%report%"::equals).count());
    }

    @Test
    @DisplayName("searchText escapes LIKE wildcards and applies to the count query too")
    void searchTextEscapedOnCountQuery() {
        BomSearchCriteria criteria = criteria("a%b_c");
        criteria.setCountQuery(true);
        List<Object> binds = new ArrayList<>();
        String sql = query(criteria, binds);

        assertTrue(sql.startsWith("SELECT COUNT(*)"));
        assertTrue(sql.contains(SEARCH_TEXT_CLAUSE));
        assertTrue(binds.contains("%a\\%b\\_c%"));
    }
}
