package org.egov.im.util;

import org.egov.im.web.models.Incident;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers recognising Uninstall / Reinstall requests raised by CRM (issue type) and by a facility user
 * (Additional Support sub-type).
 */
class InstallationTicketsTest {

    @Test
    void crmTypes() {
        assertTrue(InstallationTickets.isUninstall(issue("Uninstall", "UninstallSolarSystem")));
        assertTrue(InstallationTickets.isReinstall(issue(" reinstall ", "ReinstallSolarSystem")));
        assertFalse(InstallationTickets.isReinstall(issue("Uninstall", "UninstallSolarSystem")));
    }

    @Test
    void facilityUserSubTypes() {
        assertTrue(InstallationTickets.isUninstall(issue("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED")));
        assertTrue(InstallationTickets.isReinstall(issue("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED")));
        assertFalse(InstallationTickets.isUninstall(issue("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED")));
        assertFalse(InstallationTickets.isReinstall(issue("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED")));
        assertTrue(InstallationTickets.isHfSupport(issue("Additional Support", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED")));
    }

    @Test
    void otherTicketsAreNeither() {
        Incident inverter = issue("INVERTER", "INVERTER_NOT_WORKING");
        assertFalse(InstallationTickets.isUninstall(inverter));
        assertFalse(InstallationTickets.isReinstall(inverter));
        assertFalse(InstallationTickets.isHfSupport(inverter));
        assertFalse(InstallationTickets.isUninstall(issue(null, null)));
        assertFalse(InstallationTickets.isUninstall(null));
    }

    private static Incident issue(String type, String subType) {
        return Incident.builder().incidentType(type).incidentSubType(subType).build();
    }
}
