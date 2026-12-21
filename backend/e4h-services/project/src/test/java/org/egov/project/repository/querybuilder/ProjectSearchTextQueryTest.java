package org.egov.project.repository.querybuilder;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.models.core.ProjectSearchURLParams;
import org.egov.common.models.project.ProjectSearch;
import org.egov.common.models.project.ProjectSearchRequest;
import org.egov.project.config.ProjectConfiguration;
import org.egov.project.web.models.ExtendedProjectSearchRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The My Projects search box on /project/v2/_search: name, project type or state name. */
class ProjectSearchTextQueryTest {

    private static final String CLAUSE = "LOWER(prj.projectType) LIKE ?";
    private static final List<String> ALTERNATIVES = List.of(
            "LOWER(prj.name) LIKE ?",
            "LOWER(prj.projectType) LIKE ?",
            "LOWER(prj.additionalDetails -> 'geographyDetails' -> 'state' ->> 'name') LIKE ?");

    private final ProjectAddressQueryBuilder builder = new ProjectAddressQueryBuilder(new ProjectConfiguration());

    private static <T extends ProjectSearchRequest> T withCaller(T request) {
        User user = new User();
        user.setUuid("caller-uuid");
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        request.setRequestInfo(requestInfo);
        request.setProject(new ProjectSearch());
        return request;
    }

    private static ProjectSearchURLParams params() {
        ProjectSearchURLParams params = new ProjectSearchURLParams();
        params.setTenantId("in");
        params.setIncludeDeleted(false);
        return params;
    }

    private static ExtendedProjectSearchRequest searching(String text) {
        ExtendedProjectSearchRequest request = withCaller(new ExtendedProjectSearchRequest());
        request.setSearchText(text);
        return request;
    }

    @Test
    @DisplayName("one text matches the name, the project type or the state name, on the count query as well")
    void partialCaseInsensitiveMatchOnAnyOfThree() {
        List<Object> binds = new ArrayList<>();
        String sql = builder.getSearchCountQueryString(searching("  Karna "), params(), binds, null);

        ALTERNATIVES.forEach(alternative -> assertTrue(sql.contains(alternative), alternative));
        assertTrue(sql.contains(" OR "));
        assertEquals(3, binds.stream().filter("%karna%"::equals).count());
    }

    @Test
    @DisplayName("LIKE wildcards typed by the user are matched literally")
    void wildcardsAreEscaped() {
        List<Object> binds = new ArrayList<>();
        builder.getSearchCountQueryString(searching("50%_off"), params(), binds, null);

        assertEquals(3, binds.stream().filter("%50\\%\\_off%"::equals).count());
    }

    @Test
    @DisplayName("blank text, or a plain request from another caller, adds nothing")
    void absentMeansNoFilter() {
        assertFalse(builder.getSearchCountQueryString(searching(" "), params(), new ArrayList<>(), null).contains(CLAUSE));

        ProjectSearchRequest plain = withCaller(new ProjectSearchRequest());
        List<Object> binds = new ArrayList<>();
        assertFalse(builder.getSearchCountQueryString(plain, params(), binds, null).contains(CLAUSE));
        assertEquals(List.of("in%", "caller-uuid"), binds.subList(0, 2));
    }
}
