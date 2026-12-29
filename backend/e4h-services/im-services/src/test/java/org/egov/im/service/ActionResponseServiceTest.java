package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** How an action's fields and the assessed issue are recorded on the ticket (Q-5, Q-11). */
@SuppressWarnings("unchecked")
class ActionResponseServiceTest {

    private final ActionResponseService service = new ActionResponseService(new ObjectMapper());

    @Test
    void appendsTheFieldsStampedWithActionUserAndTime() {
        Incident stored = incident(Map.of());
        IncidentRequest request = request("SPARE_PART_NEEDED", "vendor-1", Map.of(),
                Map.of("issueObserved", "Inverter fuse blown", "sparePartToReplace", "Fuse"));

        service.apply(request, stored);

        Map<String, Object> entry = (Map<String, Object>) list(request, SPC_RESPONSES).get(0);
        assertEquals("SPARE_PART_NEEDED", entry.get("action"));
        assertEquals("vendor-1", entry.get("by"));
        assertTrue(entry.get("at") instanceof Long);
        assertEquals("Fuse", entry.get("sparePartToReplace"));
    }

    @Test
    void crmResolveKeepsResolvedByAndAssessedIssueWithItsHistory() {
        IncidentRequest request = request("RESOLVE", "crm-1", Map.of(),
                Map.of("resolvedBy", "SELCO_CRM", ASSESSED_ISSUE, Map.of("type", "Inverter", "subType", "INV_FUSE")));

        service.apply(request, incident(Map.of()));

        Map<String, Object> detail = detail(request);
        assertEquals("SELCO_CRM", detail.get(RESOLVED_BY));
        Map<String, Object> assessed = (Map<String, Object>) detail.get(ASSESSED_ISSUE);
        assertEquals("INV_FUSE", assessed.get("subType"));
        assertEquals("RESOLVE", assessed.get("action"));
        assertEquals("crm-1", assessed.get("by"));
        Map<String, Object> change = (Map<String, Object>) list(request, ASSESSED_ISSUE_HISTORY).get(0);
        assertFalse(change.containsKey("previous"));
        assertEquals(1, list(request, RESOLVE_RESPONSES).size());
    }

    @Test
    void theLatestAssessedIssueWinsAndTheHistoryKeepsTheOldValue() {
        IncidentRequest crm = request("ASSIGN", "crm-1", Map.of(),
                Map.of(ASSESSED_ISSUE, Map.of("type", "RMS Device", "subType", "RMS_OFFLINE")));
        service.apply(crm, incident(Map.of()));
        Incident afterCrm = incident(detail(crm));

        IncidentRequest techPoc = request("ASSIGN", "tp-1", detail(crm),
                Map.of(ASSESSED_ISSUE, Map.of("type", "RMS Device", "subType", "RMS_SIM")));
        service.apply(techPoc, afterCrm);

        assertEquals("RMS_SIM", ((Map<String, Object>) detail(techPoc).get(ASSESSED_ISSUE)).get("subType"));
        List<Object> history = list(techPoc, ASSESSED_ISSUE_HISTORY);
        assertEquals(2, history.size());
        Map<String, Object> previous = (Map<String, Object>) ((Map<String, Object>) history.get(1)).get("previous");
        assertEquals("RMS_OFFLINE", previous.get("subType"));
    }

    @Test
    void aBlankAssessedIssueKeepsTheCurrentOne() {
        Map<String, Object> current = Map.of(ASSESSED_ISSUE, Map.of("type", "Inverter", "subType", "INV_FUSE"));
        IncidentRequest request = request("RESOLVE", "vendor-1", current,
                Map.of("issueObserved", "Inverter fuse blown", "resolutionProvided", "Replaced it",
                        ASSESSED_ISSUE, Map.of("type", "", "subType", "")));

        service.apply(request, incident(current));

        assertEquals("INV_FUSE", ((Map<String, Object>) detail(request).get(ASSESSED_ISSUE)).get("subType"));
        assertNull(detail(request).get(ASSESSED_ISSUE_HISTORY));
    }

    @Test
    void theClientCannotRewriteServerKeysButKeepsItsOwn() {
        Map<String, Object> stored = Map.of(OOW_RESPONSES, List.of(Map.of("action", "OUT_OF_WARRANTY")));
        Map<String, Object> sent = new HashMap<>();
        sent.put(OOW_RESPONSES, List.of());                              // tries to wipe the history
        sent.put(ASSESSED_ISSUE, Map.of("type", "Forged", "subType", "X")); // tries to set it directly
        sent.put("rejectReason", List.of("Duplicate"));                  // a key clients still own
        IncidentRequest request = request("REJECT", "crm-1", sent, null);

        service.apply(request, incident(stored));

        assertEquals(1, list(request, OOW_RESPONSES).size());
        assertFalse(detail(request).containsKey(ASSESSED_ISSUE));
        assertEquals(List.of("Duplicate"), detail(request).get("rejectReason"));
    }

    @Test
    void costsAreStoredAsNumbers() {
        IncidentRequest request = request("SUBMIT_UPDATED_QUOTATION", "vendor-1", Map.of(),
                Map.of("componentCost", "1200", "transportCost", 300));

        service.apply(request, incident(Map.of()));

        Map<String, Object> entry = (Map<String, Object>) list(request, QUOTATION_REVISIONS).get(0);
        assertEquals(1200L, entry.get("componentCost"));
        assertEquals(300L, entry.get("transportCost"));
    }

    @Test
    void eachActionHasItsList() {
        assertEquals(OOW_RESPONSES, ActionResponseService.responseKey("OOW_SPARE_PART"));
        assertEquals(OOW_RESPONSES, ActionResponseService.responseKey("SUBMIT"));
        assertEquals(QUOTATION_REVISIONS, ActionResponseService.responseKey("SUBMIT_UPDATED_QUOTATION"));
        assertEquals(ACTION_RESPONSES, ActionResponseService.responseKey("DECLINE"));
    }

    private static IncidentRequest request(String action, String userUuid, Map<String, Object> incidentDetail,
                                           Map<String, Object> fields) {
        User user = new User();
        user.setUuid(userUuid);
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(user).build())
                .incident(Incident.builder().additionalDetail(new LinkedHashMap<>(incidentDetail)).build())
                .workflow(Workflow.builder().action(action).additionalDetail(fields == null ? null : new HashMap<>(fields)).build())
                .build();
    }

    private static Incident incident(Map<String, Object> detail) {
        return Incident.builder().additionalDetail(detail).build();
    }

    private static Map<String, Object> detail(IncidentRequest request) {
        return (Map<String, Object>) request.getIncident().getAdditionalDetail();
    }

    private static List<Object> list(IncidentRequest request, String key) {
        return (List<Object>) detail(request).get(key);
    }
}
