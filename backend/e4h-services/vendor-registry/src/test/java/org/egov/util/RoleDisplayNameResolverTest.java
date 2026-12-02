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
        return platformGroup(name, null, orgType, orgSubType, codes);
    }

    private static Map<String, Object> platformGroup(String name, String platform, String orgType, String orgSubType, String... codes) {
        Map<String, Object> g = new HashMap<>();
        if (platform != null) {
            g.put("platform", platform);
        }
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

    private static final List<Map<String, Object>> GROUPS_WITH_PLATFORMS = List.of(
            platformGroup("Vendor Admin", "E4H Management Hub", "VENDOR", null, "VENDOR_ADMIN"),
            platformGroup("Field Staff", "Field Assist Application", "VENDOR", null, "INSTALLATION_REPORT_PART_A_EDITOR"),
            platformGroup("AMC Field Staff", "Field Assist Application", "VENDOR", null, "AMC_FIELD_STAFF"),
            platformGroup("Vendor", "Saura-eMitra", "VENDOR", null, "COMPLAINT_RESOLVER"),
            platformGroup("No Platform Yet", null, "VENDOR", null, "SURVEYOR"));

    private void mdmsReturns(List<Map<String, Object>> groups) {
        when(configuration.getGlobalTenantId()).thenReturn("in");
        when(mdmsUtil.fetchOrgRoleGroups(any(), any())).thenReturn(
                Map.of("MdmsRes", Map.of("Organisation", Map.of("OrgRoleGroups", groups))));
    }

    @Test
    void listsEveryDistinctPlatformOfTheUsersGroups() {
        mdmsReturns(GROUPS_WITH_PLATFORMS);
        RoleDisplayNameResolver.RoleSummary summary = resolver.resolve(new RequestInfo(),
                roles("VENDOR_ADMIN", "INSTALLATION_REPORT_PART_A_EDITOR", "AMC_FIELD_STAFF", "COMPLAINT_RESOLVER"), "VENDOR", null);
        assertEquals(List.of("E4H Management Hub", "Field Assist Application", "Saura-eMitra"), summary.platforms());
        assertEquals("Vendor Admin, Field Staff, AMC Field Staff, Vendor", summary.roles());
    }

    @Test
    void aGroupWithoutAPlatformFallsBackToManagementHub() {
        mdmsReturns(GROUPS_WITH_PLATFORMS);
        assertEquals(List.of("E4H Management Hub"),
                resolver.resolve(new RequestInfo(), roles("SURVEYOR"), "VENDOR", null).platforms());
    }

    @Test
    void mdmsFailureFallsBackToManagementHub() {
        when(configuration.getGlobalTenantId()).thenReturn("in");
        when(mdmsUtil.fetchOrgRoleGroups(any(), any())).thenThrow(new RuntimeException("mdms down"));
        assertEquals(List.of("E4H Management Hub"),
                resolver.resolve(new RequestInfo(), roles("VENDOR_ADMIN"), "VENDOR", null).platforms());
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
