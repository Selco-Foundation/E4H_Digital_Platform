package org.egov.im.util;

import com.jayway.jsonpath.JsonPath;
import org.apache.commons.lang.StringUtils;
import org.egov.im.web.models.Incident;
import org.egov.tracer.model.CustomException;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.MDMS_HF_SERVICEDEFS_SEARCH;

/**
 * Facility user issues (SEM 4.0 Ticket Reporting): the Incident.ServiceDefs entries of channel HF. A
 * facility user ticket carries one of them like any other ticket - its menuPath (the component) as
 * incidentType and its serviceCode (the observation) as incidentSubType.
 */
public final class HfServiceDefs {

    public static final String SERVICE_CODE = "serviceCode";
    public static final String MENU_PATH = "menuPath";

    private HfServiceDefs() {
    }

    /**
     * Whether the incident's type and sub-type are an HF ServiceDefs entry, i.e. a facility user issue.
     */
    public static boolean isHfIssue(Object mdmsData, Incident incident) {
        String type = StringUtils.trimToEmpty(incident.getIncidentType());
        String subType = StringUtils.trimToEmpty(incident.getIncidentSubType());
        return !type.isEmpty() && !subType.isEmpty() && entries(mdmsData).stream().anyMatch(entry ->
                type.equalsIgnoreCase(text(entry, MENU_PATH)) && subType.equals(text(entry, SERVICE_CODE)));
    }

    /**
     * Whether the issue type is a component of the HF ServiceDefs.
     */
    public static boolean isHfType(Object mdmsData, String incidentType) {
        String type = StringUtils.trimToEmpty(incidentType);
        return !type.isEmpty() && entries(mdmsData).stream().anyMatch(entry -> type.equalsIgnoreCase(text(entry, MENU_PATH)));
    }

    private static List<Map<String, Object>> entries(Object mdmsData) {
        if (mdmsData == null) {
            return Collections.emptyList();
        }
        try {
            List<Map<String, Object>> entries = JsonPath.read(mdmsData, MDMS_HF_SERVICEDEFS_SEARCH);
            return entries == null ? Collections.emptyList() : entries;
        } catch (Exception e) {
            throw new CustomException("JSONPATH_ERROR", "Failed to parse MDMS HF ServiceDefs. Error: " + e.getMessage());
        }
    }

    private static String text(Map<String, Object> entry, String key) {
        Object value = entry.get(key);
        return value == null ? "" : String.valueOf(value).trim();
    }
}
