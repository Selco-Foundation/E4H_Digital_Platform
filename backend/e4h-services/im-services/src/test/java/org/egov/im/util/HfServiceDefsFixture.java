package org.egov.im.util;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * MDMS data shared by the SEM 4.0 Ticket Reporting tests: HF ServiceDefs entries (facility user
 * components and observations) and CRM ServiceDefs entries sharing their menuPath.
 */
public final class HfServiceDefsFixture {

    private HfServiceDefsFixture() {
    }

    public static Map<String, Object> mdmsData() {
        return Map.of("MdmsRes", Map.of("Incident", Map.of(
                "ServiceDefs", List.of(
                        hf("INVERTER_NOT_WORKING", "INVERTER"),
                        hf("INVERTER_DISPLAY_ISSUE", "INVERTER"),
                        hf("INVERTER_OTHER_ISSUE", "INVERTER"),
                        hf("BATTERY_OTHER_ISSUE", "BATTERY"),
                        hf("THEFT_BATTERY", "Theft"),
                        hf("ADDITIONAL_SUPPORT_SHIFTING_REQUIRED", "ADDITIONAL SUPPORT"),
                        hf("ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED", "ADDITIONAL SUPPORT"),
                        hf("ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED", "ADDITIONAL SUPPORT"),
                        crm("ShutdownInverter", "INVERTER"),
                        crm("Other", "INVERTER"),
                        crm("TheftBattery", "Theft"),
                        crm("Other", "Change Over Switch")))));
    }

    private static Map<String, Object> hf(String serviceCode, String menuPath) {
        Map<String, Object> entry = crm(serviceCode, menuPath);
        entry.put("channel", "HF");
        return entry;
    }

    private static Map<String, Object> crm(String serviceCode, String menuPath) {
        Map<String, Object> entry = new HashMap<>();
        entry.put("serviceCode", serviceCode);
        entry.put("menuPath", menuPath);
        entry.put("priority", "High");
        entry.put("active", true);
        return entry;
    }
}
