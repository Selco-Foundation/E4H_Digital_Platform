package org.egov.im.validator;

import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.*;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** Who may set the assessed issue, with which actions and to what (Q-5, Q-19). */
class AssessedIssueValidationTest {

    private static final Object MDMS = Map.of("MdmsRes", Map.of("Incident", Map.of("ServiceDefs", List.of(
            Map.of("menuPath", "Inverter", "serviceCode", "INV_FUSE", "channel", "CRM"),
            Map.of("menuPath", "Inverter", "serviceCode", "HF_INV_OBS", "channel", "HF"),
            Map.of("menuPath", "RMS Device", "serviceCode", "RMS_OFFLINE")))));

    private final ServiceRequestValidator validator = new ServiceRequestValidator(null, null, null, null, null, null, null, null);

    @Test
    void aFacilityTicketCanTakeAnyCrmIssue() {
        assertDoesNotThrow(() -> check("RESOLVE", "Inverter", "INV_FUSE", stored("HCR", "Panel")));
    }

    @Test
    void decliningCannotCarryAnAssessedIssue() {
        assertCode(ASSESSED_ISSUE_NOT_ALLOWED, () -> check("REJECT", "Inverter", "INV_FUSE", stored("HCR", "Panel")));
    }

    @Test
    void rmsGeneratedAndCrmRaisedTicketsAreNotEditable() {
        assertCode(ASSESSED_ISSUE_NOT_EDITABLE, () -> check("RESOLVE", "Inverter", "INV_FUSE", stored("RMS", "Panel")));
        assertCode(ASSESSED_ISSUE_NOT_EDITABLE, () -> check("RESOLVE", "Inverter", "INV_FUSE", stored("CRM", "Panel")));
    }

    @Test
    void anRmsDeviceTicketKeepsItsTypeEvenWhenACrmRaisedIt() {
        assertDoesNotThrow(() -> check("ASSIGN", "RMS Device", "RMS_OFFLINE", stored("CRM", "RMS Device")));
        assertCode(ASSESSED_ISSUE_NOT_EDITABLE, () -> check("RESOLVE", "Inverter", "INV_FUSE", stored("HCR", "RMS Device")));
    }

    @Test
    void thePairMustBeACrmServiceDef() {
        assertCode(ASSESSED_ISSUE_INVALID, () -> check("RESOLVE", "Inverter", "HF_INV_OBS", stored("HCR", "Panel")));
        assertCode(ASSESSED_ISSUE_INVALID, () -> check("RESOLVE", "Inverter", "NOT_A_CODE", stored("HCR", "Panel")));
    }

    @Test
    void aBlankValueIsNotChecked() {
        assertDoesNotThrow(() -> check("REJECT", "", "", stored("RMS", "Panel")));
    }

    private void check(String action, String type, String subType, Incident stored) {
        IncidentRequest request = IncidentRequest.builder()
                .incident(Incident.builder().build())
                .workflow(Workflow.builder().action(action)
                        .additionalDetail(Map.of(ASSESSED_ISSUE, Map.of("type", type, "subType", subType))).build())
                .build();
        validator.validateAssessedIssue(request, stored, MDMS);
    }

    private static Incident stored(String reporterType, String incidentType) {
        return Incident.builder().reporterType(reporterType).incidentType(incidentType).build();
    }

    private static void assertCode(String code, org.junit.jupiter.api.function.Executable e) {
        assertEquals(code, assertThrows(CustomException.class, e).getCode());
    }
}
