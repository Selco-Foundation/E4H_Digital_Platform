package org.egov.util;

import org.egov.common.contract.request.RequestInfo;
import org.egov.config.Configuration;
import org.egov.web.models.Role;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** The email names roles the way the org users table does. */
@ExtendWith(MockitoExtension.class)
class RoleDisplayNameResolverTest {

    @Mock private MDMSUtil mdmsUtil;
    @Mock private Configuration configuration;

    @InjectMocks
    private RoleDisplayNameResolver resolver;

    private static Map<String, Object> group(String name, String orgType, String orgSubType, String... codes) {
        Map<String, Object> g = new HashMap<>();
        g.put("name", name);
        g.put("orgType", orgType);
        if (orgSubType != null) {
            g.put("orgSubType", orgSubType);
        }
        g.put("roleCodes", List.of(codes));
        return g;
    }

    private static List<Role> roles(String... codes) {
        return Arrays.stream(codes).map(c -> Role.builder().code(c).name(c + " name").build()).toList();
    }

    private static final List<Map<String, Object>> GROUPS = List.of(
            group("Vendor Admin", "VENDOR", null, "VENDOR_ADMIN"),
            group("CRM", "VENDOR", null, "COMPLAINT_ASSESSOR", "COMPLAINANT"),
            group("Technician", "VENDOR", null, "TECHNICIAN"),
            group("AMC Vendor Admin", "VENDOR", "AMC", "VENDOR_ADMIN"),
            group("Organisation Admin", "PLATFORM", null, "ORG_ADMIN"));

    @Test
    void namesEveryGroupWhoseCodesTheUserHoldsAll() {
        assertEquals("Vendor Admin, CRM",
                RoleDisplayNameResolver.describe(GROUPS, roles("EMPLOYEE", "VENDOR_ADMIN", "COMPLAINT_ASSESSOR", "COMPLAINANT"), "VENDOR", null));
    }

    @Test
    void aGroupMissingOneCodeIsNotNamed() {
        assertEquals("Vendor Admin",
                RoleDisplayNameResolver.describe(GROUPS, roles("VENDOR_ADMIN", "COMPLAINT_ASSESSOR"), "VENDOR", null));
    }

    @Test
    void onlyGroupsOfTheOrgsTypeAndSubtypeCount() {
        assertEquals("AMC Vendor Admin",
                RoleDisplayNameResolver.describe(GROUPS, roles("VENDOR_ADMIN"), "VENDOR", "AMC"));
        assertEquals("Organisation Admin",
                RoleDisplayNameResolver.describe(GROUPS, roles("ORG_ADMIN", "VENDOR_ADMIN"), "PLATFORM", null));
    }

    @Test
    void readsTheGroupsFromMdms() {
        when(configuration.getGlobalTenantId()).thenReturn("in");
        when(mdmsUtil.fetchOrgRoleGroups(any(), any())).thenReturn(
                Map.of("MdmsRes", Map.of("Organisation", Map.of("OrgRoleGroups", GROUPS))));

        assertEquals("Technician", resolver.describe(new RequestInfo(), roles("EMPLOYEE", "TECHNICIAN"), "VENDOR", null));
    }

    @Test
    void fallsBackToRoleNamesWhenNoGroupMatches() {
        when(configuration.getGlobalTenantId()).thenReturn("in");
        when(mdmsUtil.fetchOrgRoleGroups(any(), any())).thenReturn(
                Map.of("MdmsRes", Map.of("Organisation", Map.of("OrgRoleGroups", GROUPS))));

        assertEquals("SURVEYOR name", resolver.describe(new RequestInfo(), roles("EMPLOYEE", "SURVEYOR"), "VENDOR", null));
    }

    @Test
    void fallsBackToRoleNamesWhenMdmsFails() {
        when(configuration.getGlobalTenantId()).thenReturn("in");
        when(mdmsUtil.fetchOrgRoleGroups(any(), any())).thenThrow(new RuntimeException("mdms down"));

        assertEquals("VENDOR_ADMIN name", resolver.describe(new RequestInfo(), roles("EMPLOYEE", "VENDOR_ADMIN"), "VENDOR", null));
    }
}
