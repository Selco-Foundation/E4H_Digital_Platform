package org.egov.im.service;

import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.workflow.ProcessInstance;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.ACTION_LIMIT_REACHED;
import static org.egov.im.util.IMConstants.ASSIGN_NEW_VENDOR;
import static org.egov.im.util.IMConstants.MARK_OUT_OF_SCOPE_ACTION;
import static org.egov.im.util.IMConstants.OOS_SEND_BACK;
import static org.egov.im.util.IMConstants.OOW_SEND_BACK;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ActionLimitServiceTest {

    private static final String HIGH = "Incident_High";

    private final ActionLimitService service = new ActionLimitService();

    /** The two records of design/mdms-limit/ActionLimits.data.json. */
    private final List<Map<String, Object>> limits = List.of(
            record(OOS_SEND_BACK, 3, true, HIGH, "Incident_Medium", "Incident_Low"),
            record(OOW_SEND_BACK, 3, true, HIGH, "Incident_Medium", "Incident_Low"));

    @Test
    void countsFromZeroToTheLimit() {
        List<String> taken = new ArrayList<>(List.of("APPLY", "ASSIGN", MARK_OUT_OF_SCOPE_ACTION));
        for (int used = 0; used <= 3; used++) {
            ActionLimitService.Usage usage = service.evaluate(OOS_SEND_BACK, HIGH, history(taken), limits).orElseThrow();
            assertEquals(used, usage.used());
            assertEquals(3, usage.max());
            assertEquals(used == 3, usage.reached());
            taken.add(OOS_SEND_BACK);
            taken.add(MARK_OUT_OF_SCOPE_ACTION);
        }
    }

    @Test
    void assigningANewVendorStartsTheCountAgain() {
        List<ProcessInstance> history = history(List.of(OOS_SEND_BACK, OOS_SEND_BACK, OOS_SEND_BACK,
                ASSIGN_NEW_VENDOR, OOS_SEND_BACK));

        assertEquals(1, service.evaluate(OOS_SEND_BACK, HIGH, history, limits).orElseThrow().used());
    }

    @Test
    void historyOrderDoesNotMatter() {
        List<ProcessInstance> history = history(List.of(OOS_SEND_BACK, OOS_SEND_BACK, ASSIGN_NEW_VENDOR));
        Collections.reverse(history);

        assertEquals(0, service.evaluate(OOS_SEND_BACK, HIGH, history, limits).orElseThrow().used());
    }

    @Test
    void spocAndTechPocSendBacksAreCountedApart() {
        List<ProcessInstance> history = history(List.of(OOS_SEND_BACK, OOS_SEND_BACK, OOS_SEND_BACK, OOW_SEND_BACK));

        assertTrue(service.evaluate(OOS_SEND_BACK, HIGH, history, limits).orElseThrow().reached());
        assertEquals(1, service.evaluate(OOW_SEND_BACK, HIGH, history, limits).orElseThrow().used());
    }

    @Test
    void anActionNoRecordNamesHasNoLimit() {
        assertTrue(service.evaluate("ASSIGN", HIGH, history(List.of("ASSIGN")), limits).isEmpty());
        assertFalse(service.isLimited("ASSIGN", limits));
        assertTrue(service.isLimited(OOW_SEND_BACK, limits));
    }

    @Test
    void aRecordForOtherBusinessServicesDoesNotApply() {
        List<Map<String, Object>> highOnly = List.of(record(OOS_SEND_BACK, 1, true, HIGH));

        assertTrue(service.evaluate(OOS_SEND_BACK, "Incident_Low", history(List.of(OOS_SEND_BACK)), highOnly).isEmpty());
        assertTrue(service.evaluate(OOS_SEND_BACK, HIGH, history(List.of(OOS_SEND_BACK)), highOnly).orElseThrow().reached());
    }

    @Test
    void checkRefusesOnlyOnceTheLimitIsReached() {
        assertDoesNotThrow(() -> service.check(OOS_SEND_BACK, HIGH, history(List.of(OOS_SEND_BACK, OOS_SEND_BACK)), limits));

        CustomException e = assertThrows(CustomException.class, () -> service.check(OOS_SEND_BACK, HIGH,
                history(List.of(OOS_SEND_BACK, OOS_SEND_BACK, OOS_SEND_BACK)), limits));
        assertEquals(ACTION_LIMIT_REACHED, e.getCode());
    }

    @Test
    void limitsReadsActiveRecordsFromTheMdmsResponse() {
        Map<String, Object> mdmsData = Map.of("MdmsRes", Map.of("Incident", Map.of("ActionLimits", List.of(
                record(OOS_SEND_BACK, 3, true, HIGH),
                record(OOW_SEND_BACK, 3, false, HIGH)))));

        List<Map<String, Object>> read = service.limits(mdmsData);

        assertEquals(1, read.size());
        assertEquals(OOS_SEND_BACK, read.get(0).get("code"));
    }

    @Test
    void missingActionLimitsMeansNoLimits() {
        assertTrue(service.limits(Map.of("MdmsRes", Map.of("Incident", Map.of()))).isEmpty());
        assertTrue(service.limits(null).isEmpty());
    }

    private static Map<String, Object> record(String action, int max, boolean active, String... businessServices) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("code", action);
        r.put("actions", List.of(action));
        r.put("max", max);
        r.put("resetOn", List.of(ASSIGN_NEW_VENDOR));
        r.put("businessServices", List.of(businessServices));
        r.put("active", active);
        return r;
    }

    /** Process instances for the given actions, oldest first. */
    private static List<ProcessInstance> history(List<String> actions) {
        List<ProcessInstance> history = new ArrayList<>();
        for (int i = 0; i < actions.size(); i++) {
            history.add(ProcessInstance.builder()
                    .action(actions.get(i))
                    .auditDetails(AuditDetails.builder().lastModifiedTime(1_000L * (i + 1)).build())
                    .build());
        }
        return history;
    }
}
