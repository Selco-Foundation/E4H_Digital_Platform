package org.egov.inbox.repository.builder.V2;

import org.egov.inbox.util.RoleJurisdictionScope;
import org.egov.inbox.web.model.V2.SearchParam;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * The CONTAINS operator backs the inbox's partial "type a few characters" search box. It is a new
 * operator, so params configured with any other operator are untouched by it.
 */
@ExtendWith(MockitoExtension.class)
class InboxContainsSearchTest {

    private static final String KEY = "searchText";
    private static final String ID_PATH = "Data.incident.incidentId.keyword";
    private static final String NAME_PATH = "Data.incident.facilityName.keyword";

    @Mock
    private RoleJurisdictionScope roleJurisdictionScope;

    @InjectMocks
    private InboxQueryBuilder queryBuilder;

    private Map<String, String> nameToPathMap;
    private Map<String, SearchParam.Operator> nameToOperator;

    @BeforeEach
    void setUp() {
        nameToPathMap = new HashMap<>();
        nameToPathMap.put(KEY, ID_PATH + ", " + NAME_PATH);
        nameToOperator = new HashMap<>();
        nameToOperator.put(KEY, SearchParam.Operator.CONTAINS);
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> clauseFor(Object value) {
        Map<String, Object> params = new HashMap<>();
        params.put(KEY, value);
        return (Map<String, Object>) ReflectionTestUtils.invokeMethod(queryBuilder, "prepareMustClauseChild",
                params, KEY, nameToPathMap, nameToOperator);
    }

    @Test
    @SuppressWarnings("unchecked")
    void matchesAnyConfiguredFieldCaseInsensitively() {
        Map<String, Object> clause = clauseFor("  phc ");

        Map<String, Object> bool = (Map<String, Object>) clause.get("bool");
        assertEquals(1, bool.get("minimum_should_match"));
        List<Map<String, Object>> should = (List<Map<String, Object>>) bool.get("should");
        assertEquals(2, should.size());

        Map<String, Object> first = (Map<String, Object>) ((Map<String, Object>) should.get(0).get("wildcard")).get(ID_PATH);
        assertEquals("*phc*", first.get("value"));
        assertEquals(Boolean.TRUE, first.get("case_insensitive"));
        assertTrue(((Map<String, Object>) should.get(1).get("wildcard")).containsKey(NAME_PATH));
    }

    @Test
    @SuppressWarnings("unchecked")
    void escapesWildcardCharactersSoTheyMatchLiterally() {
        Map<String, Object> clause = clauseFor("a*b?c\\");

        Map<String, Object> bool = (Map<String, Object>) clause.get("bool");
        List<Map<String, Object>> should = (List<Map<String, Object>>) bool.get("should");
        Map<String, Object> first = (Map<String, Object>) ((Map<String, Object>) should.get(0).get("wildcard")).get(ID_PATH);
        assertEquals("*a\\*b\\?c\\\\*", first.get("value"));
    }

    @Test
    void blankTextAddsNoClause() {
        assertTrue(clauseFor("   ").isEmpty());
        assertTrue(clauseFor(null).isEmpty());
    }

    @Test
    void noConfiguredPathAddsNoClause() {
        nameToPathMap.remove(KEY);
        assertTrue(clauseFor("phc").isEmpty());
    }
}
