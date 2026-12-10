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
 * The free-text searchText filter on the activity-facility search.
 */
class ActivityQueryBuilderTest {

    private static final String UUID = "caller-uuid";

    private static final String SEARCH_TEXT_CLAUSE = "( fac.facility_name ILIKE ? ESCAPE '\\' OR fac.hfr_id ILIKE ? ESCAPE '\\'"
            + " OR fac.nin_id ILIKE ? ESCAPE '\\' OR ac.name ILIKE ? ESCAPE '\\' )";

    private ActivityConfiguration config;

    @BeforeEach
    void setUp() {
        config = new ActivityConfiguration();
        // Needed by the pagination wrapper, not by anything under test here.
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
    }

    private ActivityQueryBuilder builder() {
        return new ActivityQueryBuilder(config);
    }

    private static ActivityFacilitySearchRequest request(String uuid, String... roleCodes) {
        User user = new User();
        user.setUuid(uuid);
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(ActivityFacilitySearchCriteria.builder().tenantId("in").build())
                .build();
    }

    private static URLParams params() {
        return URLParams.builder().limit(10).offset(0).tenantId("in").includeDeleted(false).build();
    }

    private String query(ActivityFacilitySearchRequest request, List<Object> binds) {
        return builder().getActivityFacilitySearchQuery(request, params(), binds);
    }

    @Test
    @DisplayName("no searchText leaves the query and binds exactly as before")
    void noSearchTextUnchanged() {
        List<Object> without = new ArrayList<>();
        String baseline = query(request(UUID, "PROJECT_MANAGER"), without);

        ActivityFacilitySearchRequest blank = request(UUID, "PROJECT_MANAGER");
        blank.getCriteria().setSearchText("   ");
        List<Object> withBlank = new ArrayList<>();

        assertEquals(baseline, query(blank, withBlank));
        assertEquals(without, withBlank);
        assertFalse(baseline.contains("ILIKE"));
    }

    @Test
    @DisplayName("searchText adds one bracketed OR group with a trimmed contains pattern per column")
    void searchTextAddsContainsClause() {
        ActivityFacilitySearchRequest request = request(UUID, "PROJECT_MANAGER");
        request.getCriteria().setSearchText("  phc ");
        List<Object> binds = new ArrayList<>();
        String sql = query(request, binds);

        assertTrue(sql.contains(SEARCH_TEXT_CLAUSE), sql);
        assertFalse(sql.contains("phc"), "user text is bound, never concatenated");
        assertEquals(4, binds.stream().filter("%phc%"::equals).count());
    }

    @Test
    @DisplayName("searchText escapes LIKE wildcards and applies to the count query too")
    void searchTextEscapedOnCountQuery() {
        ActivityFacilitySearchRequest request = request(UUID, "PROJECT_MANAGER");
        request.getCriteria().setSearchText("50%_a\\b");
        request.getCriteria().setCountQuery(true);
        List<Object> binds = new ArrayList<>();
        String sql = query(request, binds);

        assertTrue(sql.startsWith("SELECT COUNT(*)"));
        assertTrue(sql.contains(SEARCH_TEXT_CLAUSE));
        assertTrue(binds.contains("%50\\%\\_a\\\\b%"));
    }
}
