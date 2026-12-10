package org.egov.repository.querybuilder;

import org.egov.common.models.core.URLParams;
import org.egov.config.Configuration;
import org.egov.web.models.OrgUserSearchCriteria;
import org.egov.web.models.OrgUserSearchRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class OrganisationUserQueryBuilderSearchTextTest {

    private final OrganisationUserQueryBuilder builder = new OrganisationUserQueryBuilder(new Configuration());

    private static OrgUserSearchRequest request(OrgUserSearchCriteria criteria) {
        return OrgUserSearchRequest.builder().criteria(criteria).build();
    }

    private static URLParams params() {
        return URLParams.builder().build();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void blankSearchTextLeavesQueryUnchanged(String searchText) {
        OrgUserSearchCriteria base = OrgUserSearchCriteria.builder().organizationId(List.of("org-1")).build();
        OrgUserSearchCriteria withText = OrgUserSearchCriteria.builder().organizationId(List.of("org-1")).searchText(searchText).build();

        List<Object> baseParams = new ArrayList<>();
        List<Object> textParams = new ArrayList<>();
        String baseQuery = builder.getOrganisationUserSearchQuery(request(base), params(), baseParams, true);
        String textQuery = builder.getOrganisationUserSearchQuery(request(withText), params(), textParams, true);

        assertEquals(baseQuery, textQuery);
        assertEquals(baseParams, textParams);
    }

    @Test
    void searchTextAddsBracketedExistsGroupWithOneParamPerColumn() {
        OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder()
                .organizationId(List.of("org-1")).searchText("  Sel  ").build();
        List<Object> preparedStmtList = new ArrayList<>();

        String query = builder.getOrganisationUserSearchQuery(request(criteria), params(), preparedStmtList, true);

        assertTrue(query.contains("ou.organizationid IN"));
        assertTrue(query.contains(" AND EXISTS (SELECT 1 FROM eg_org org WHERE org.id = ou.organizationid"
                + " AND (org.name ILIKE ? ESCAPE '\\' OR org.code ILIKE ? ESCAPE '\\'))"), query);
        assertTrue(query.contains("ou.isdeleted = false"));
        assertEquals(List.of("org-1", "%Sel%", "%Sel%"), preparedStmtList);
        assertFalse(query.contains("Sel"), "user text must never be concatenated into SQL");
    }

    @Test
    void searchTextAloneStartsTheWhereClause() {
        OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder().searchText("abc").build();
        List<Object> preparedStmtList = new ArrayList<>();

        String query = builder.getOrganisationUserSearchQuery(request(criteria), params(), preparedStmtList, true);

        assertTrue(query.contains("eg_org_user ou  WHERE  EXISTS ("), query);
        assertEquals(List.of("%abc%", "%abc%"), preparedStmtList);
    }

    @Test
    void escapesLikeWildcardsBackslashFirst() {
        assertEquals("50\\%\\_a\\\\b", OrganisationUserQueryBuilder.escapeLikeWildcards("50%_a\\b"));
    }
}
