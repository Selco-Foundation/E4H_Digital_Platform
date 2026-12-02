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
 * A user's roles as the org screens name them.
 *
 * The UI never shows role codes. It shows `Organisation.OrgRoleGroups` names: of the groups for
 * the org's type and subtype, every group whose `roleCodes` the user holds all of. This is the
 * same rule as the org users table, so an email names a role exactly as the admin saw it on screen.
 */
@Component
@Slf4j
public class RoleDisplayNameResolver {

    private static final String GROUPS_PATH = "$.MdmsRes." + MDMS_ORGANIZATION_MODULE_NAME + "." + MASTER_ORG_ROLE_GROUPS + "[*]";

    private final MDMSUtil mdmsUtil;
    private final Configuration configuration;

    @Autowired
    public RoleDisplayNameResolver(MDMSUtil mdmsUtil, Configuration configuration) {
        this.mdmsUtil = mdmsUtil;
        this.configuration = configuration;
    }

    /**
     * The UI names of these roles, comma separated. Falls back to the roles' own names when MDMS
     * cannot be read or no group matches: a missing role line must never stop an email.
     */
    public String describe(RequestInfo requestInfo, List<Role> roles, String orgType, String orgSubType) {
        try {
            List<Map<String, Object>> groups = JsonPath.read(
                    mdmsUtil.fetchOrgRoleGroups(requestInfo, configuration.getGlobalTenantId()), GROUPS_PATH);
            String names = describe(groups, roles, orgType, orgSubType);
            if (StringUtils.isNotBlank(names)) {
                return names;
            }
            log.warn("No OrgRoleGroups entry matches the roles of a {} org; naming roles directly", orgType);
        } catch (Exception e) {
            log.warn("Could not read OrgRoleGroups from MDMS; naming roles directly", e);
        }
        return fallback(roles);
    }

    /** The matching rule on its own, given the groups. */
    static String describe(List<Map<String, Object>> groups, List<Role> roles, String orgType, String orgSubType) {
        Set<String> held = roles == null ? Set.of() : roles.stream()
                .filter(Objects::nonNull).map(Role::getCode).filter(Objects::nonNull).collect(Collectors.toSet());
        if (groups == null || held.isEmpty()) {
            return null;
        }
        return groups.stream()
                .filter(g -> Objects.equals(StringUtils.trimToNull(text(g, "orgType")), StringUtils.trimToNull(orgType)))
                .filter(g -> Objects.equals(StringUtils.trimToNull(text(g, "orgSubType")), StringUtils.trimToNull(orgSubType)))
                .filter(g -> g.get("roleCodes") instanceof Collection<?> codes && !codes.isEmpty()
                        && codes.stream().allMatch(code -> held.contains(String.valueOf(code))))
                .map(g -> text(g, "name"))
                .filter(StringUtils::isNotBlank)
                .distinct()
                .collect(Collectors.joining(", "));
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

    private static String text(Map<String, Object> group, String key) {
        Object value = group.get(key);
        return value == null ? null : value.toString();
    }
}
