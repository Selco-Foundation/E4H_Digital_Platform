package org.egov.im.util;

import org.egov.im.web.models.Incident;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers telling a facility user issue (HF ServiceDefs entry) from a CRM one by type and sub-type.
 */
class HfServiceDefsTest {

    private final Map<String, Object> mdmsData = HfServiceDefsFixture.mdmsData();

    @Test
    void hfIssueIsMatchedOnTypeAndSubType() {
        assertTrue(HfServiceDefs.isHfIssue(mdmsData, issue("INVERTER", "INVERTER_NOT_WORKING")));
        assertTrue(HfServiceDefs.isHfIssue(mdmsData, issue("theft", "THEFT_BATTERY")));
        assertFalse(HfServiceDefs.isHfIssue(mdmsData, issue("INVERTER", "ShutdownInverter")));
        assertFalse(HfServiceDefs.isHfIssue(mdmsData, issue("Theft", "TheftBattery")));
        assertFalse(HfServiceDefs.isHfIssue(mdmsData, issue("BATTERY", "INVERTER_NOT_WORKING")));
        assertFalse(HfServiceDefs.isHfIssue(mdmsData, issue("INVERTER", null)));
        assertFalse(HfServiceDefs.isHfIssue(null, issue("INVERTER", "INVERTER_NOT_WORKING")));
    }

    @Test
    void hfTypeIsAnyMenuPathOfTheHfEntries() {
        assertTrue(HfServiceDefs.isHfType(mdmsData, "ADDITIONAL SUPPORT"));
        assertTrue(HfServiceDefs.isHfType(mdmsData, " inverter "));
        assertFalse(HfServiceDefs.isHfType(mdmsData, "Change Over Switch"));
        assertFalse(HfServiceDefs.isHfType(mdmsData, ""));
    }

    private static Incident issue(String type, String subType) {
        return Incident.builder().incidentType(type).incidentSubType(subType).build();
    }
}
