package org.egov.util;

import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.config.Configuration;
import org.egov.web.models.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import static org.egov.util.OrganisationConstant.MASTER_ORG_ROLE_GROUPS;
import static org.egov.util.OrganisationConstant.MDMS_ORGANIZATION_MODULE_NAME;

/**
 * A user's roles as the org screens name them, and the platforms those roles log in to.
 *
 * The UI never shows role codes. It shows `Organisation.OrgRoleGroups` names: of the groups for
 * the org's type and subtype, every group whose `roleCodes` the user holds all of. This is the
 * same rule as the org users table, so an email names a role exactly as the admin saw it on screen.
 * The same matched groups carry each group's `platform` ("E4H Management Hub", "Field Assist
 * Application", "Saura-eMitra"); a user with several groups gets every distinct one.
 */
@Component
@Slf4j
public class RoleDisplayNameResolver {

    /** Where a user logs in when no matched group names a platform: what the email always said. */
    public static final String DEFAULT_PLATFORM = "E4H Management Hub";

    private static final String GROUPS_PATH = "$.MdmsRes." + MDMS_ORGANIZATION_MODULE_NAME + "." + MASTER_ORG_ROLE_GROUPS + "[*]";

    private final MDMSUtil mdmsUtil;
    private final Configuration configuration;

    @Autowired
    public RoleDisplayNameResolver(MDMSUtil mdmsUtil, Configuration configuration) {
        this.mdmsUtil = mdmsUtil;
        this.configuration = configuration;
    }

    /** The role line and the platforms for one user's email. */
    public record RoleSummary(String roles, List<String> platforms) {
    }

    /**
     * Role names and platforms for these roles. Falls back to the roles' own names and to
     * {@link #DEFAULT_PLATFORM} when MDMS cannot be read or nothing matches: a missing line must
     * never stop an email.
     */
    public RoleSummary resolve(RequestInfo requestInfo, List<Role> roles, String orgType, String orgSubType) {
        List<Map<String, Object>> matched = List.of();
        try {
            List<Map<String, Object>> groups = JsonPath.read(
                    mdmsUtil.fetchOrgRoleGroups(requestInfo, configuration.getGlobalTenantId()), GROUPS_PATH);
            matched = matchingGroups(groups, roles, orgType, orgSubType);
            if (matched.isEmpty()) {
                log.warn("No OrgRoleGroups entry matches the roles of a {} org; naming roles directly", orgType);
            }
        } catch (Exception e) {
            log.warn("Could not read OrgRoleGroups from MDMS; naming roles directly", e);
        }
        String names = joinDistinct(matched, "name");
        List<String> platforms = distinct(matched, "platform");
        return new RoleSummary(
                StringUtils.isNotBlank(names) ? names : fallback(roles),
                platforms.isEmpty() ? List.of(DEFAULT_PLATFORM) : platforms);
    }

    /** The UI names of these roles, comma separated. See {@link #resolve}. */
    public String describe(RequestInfo requestInfo, List<Role> roles, String orgType, String orgSubType) {
        return resolve(requestInfo, roles, orgType, orgSubType).roles();
    }

    /** The groups the UI would show for these roles: right org type and subtype, every role code held. */
    static List<Map<String, Object>> matchingGroups(List<Map<String, Object>> groups, List<Role> roles,
                                                    String orgType, String orgSubType) {
        Set<String> held = roles == null ? Set.of() : roles.stream()
                .filter(Objects::nonNull).map(Role::getCode).filter(Objects::nonNull).collect(Collectors.toSet());
        if (groups == null || held.isEmpty()) {
            return List.of();
        }
        return groups.stream()
                .filter(g -> Objects.equals(StringUtils.trimToNull(text(g, "orgType")), StringUtils.trimToNull(orgType)))
                .filter(g -> Objects.equals(StringUtils.trimToNull(text(g, "orgSubType")), StringUtils.trimToNull(orgSubType)))
                .filter(g -> g.get("roleCodes") instanceof Collection<?> codes && !codes.isEmpty()
                        && codes.stream().allMatch(code -> held.contains(String.valueOf(code))))
                .toList();
    }

    /** The matching rule for names on its own, given the groups. */
    static String describe(List<Map<String, Object>> groups, List<Role> roles, String orgType, String orgSubType) {
        String names = joinDistinct(matchingGroups(groups, roles, orgType, orgSubType), "name");
        return StringUtils.isBlank(names) ? null : names;
    }

    /** Every role but the EMPLOYEE role every org user is given, by name where there is one. */
    static String fallback(List<Role> roles) {
        if (roles == null) {
            return null;
        }
        return roles.stream()
                .filter(Objects::nonNull)
                .filter(r -> !"EMPLOYEE".equalsIgnoreCase(r.getCode()))
                .map(r -> StringUtils.defaultIfBlank(r.getName(), r.getCode()))
                .distinct()
                .collect(Collectors.joining(", "));
    }

    private static List<String> distinct(List<Map<String, Object>> groups, String key) {
        return groups.stream()
                .map(g -> StringUtils.trimToNull(text(g, key)))
                .filter(Objects::nonNull)
                .distinct()
                .toList();
    }

    private static String joinDistinct(List<Map<String, Object>> groups, String key) {
        return String.join(", ", distinct(groups, key));
    }

    private static String text(Map<String, Object> group, String key) {
        Object value = group.get(key);
        return value == null ? null : value.toString();
    }
}
