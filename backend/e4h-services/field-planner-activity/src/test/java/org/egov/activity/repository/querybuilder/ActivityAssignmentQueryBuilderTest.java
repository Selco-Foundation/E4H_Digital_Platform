package org.egov.activity.repository.querybuilder;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityAssignmentSearchCriteria;
import org.egov.activity.web.models.ActivityAssignmentSearchRequest;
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
 * The free-text searchText filter on the activity-assignment search.
 */
class ActivityAssignmentQueryBuilderTest {

    private static final String UUID = "caller-uuid";
    private static final String SEARCH_TEXT_CLAUSE = "( fp.name ILIKE ? ESCAPE '\\' )";

    private ActivityAssignmentQueryBuilder builder;

    @BeforeEach
    void setUp() {
        ActivityConfiguration config = new ActivityConfiguration();
        config.setDefaultLimit(10);
        config.setDefaultOffset(0);
        config.setMaxLimit(1000);
        builder = new ActivityAssignmentQueryBuilder(config);
    }

    private static ActivityAssignmentSearchRequest request(String uuid, String... roleCodes) {
        User user = new User();
        user.setUuid(uuid);
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityAssignmentSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(ActivityAssignmentSearchCriteria.builder().tenantId("in").build())
                .build();
    }

    private String query(ActivityAssignmentSearchRequest request, List<Object> binds) {
        URLParams params = URLParams.builder().limit(10).offset(0).tenantId("in").includeDeleted(false).build();
        return builder.getActivityAssignmentSearchQuery(request, params, binds);
    }

    @Test
    @DisplayName("no searchText leaves the query and binds exactly as before")
    void noSearchTextUnchanged() {
        List<Object> without = new ArrayList<>();
        String baseline = query(request(UUID, "PROJECT_MANAGER"), without);

        ActivityAssignmentSearchRequest blank = request(UUID, "PROJECT_MANAGER");
        blank.getCriteria().setSearchText("");
        List<Object> withBlank = new ArrayList<>();

        assertEquals(baseline, query(blank, withBlank));
        assertEquals(without, withBlank);
        assertFalse(baseline.contains("ILIKE"));
    }

    @Test
    @DisplayName("searchText matches the field plan name, on the fetch and the count query")
    void searchTextAddsContainsClause() {
        for (boolean count : new boolean[]{false, true}) {
            ActivityAssignmentSearchRequest request = request(UUID, "PROJECT_MANAGER");
            request.getCriteria().setSearchText(" Zq_9 ");
            request.getCriteria().setCountQuery(count);
            List<Object> binds = new ArrayList<>();
            String sql = query(request, binds);

            assertTrue(sql.contains(SEARCH_TEXT_CLAUSE), sql);
            assertFalse(sql.contains("Zq"), "user text is bound, never concatenated");
            assertTrue(binds.contains("%Zq\\_9%"));
        }
    }
}
