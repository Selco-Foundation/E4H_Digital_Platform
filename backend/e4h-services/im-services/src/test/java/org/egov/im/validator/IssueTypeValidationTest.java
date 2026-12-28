package org.egov.im.validator;

import org.egov.im.util.HfServiceDefsFixture;
import org.egov.im.web.models.Document;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers the create-time issue checks: the type / sub-type pair must be a ServiceDefs entry, and a
 * facility user's theft report needs the FIR (SEM 4.0 Ticket Reporting).
 */
class IssueTypeValidationTest {

    private static final Document FIR = Document.builder().documentType("FIR").fileStoreId("fs-fir").build();
    private static final Document PHOTO = Document.builder().documentType("PHOTO").fileStoreId("fs-photo").build();

    private final ServiceRequestValidator validator = new ServiceRequestValidator(null, null, null, null, null, null, null, null);

    private final Map<String, Object> mdmsData = HfServiceDefsFixture.mdmsData();

    @Test
    void facilityUserTheftNeedsFir() {
        assertTrue(firErrors("Theft", "THEFT_BATTERY", List.of(PHOTO, FIR)).isEmpty());
        assertTrue(firErrors("Theft", "THEFT_BATTERY", null).containsKey("FIR_DOCUMENT_MANDATORY"));
        assertTrue(firErrors("Theft", "THEFT_BATTERY", List.of(PHOTO)).containsKey("FIR_DOCUMENT_MANDATORY"));
        assertTrue(firErrors("Theft", "THEFT_BATTERY",
                List.of(Document.builder().documentType("FIR").fileStoreId(" ").build())).containsKey("FIR_DOCUMENT_MANDATORY"));
    }

    @Test
    void crmTheftAndOtherIssuesNeedNoFir() {
        assertTrue(firErrors("Theft", "TheftBattery", null).isEmpty());
        assertTrue(firErrors("INVERTER", "INVERTER_NOT_WORKING", null).isEmpty());
    }

    @Test
    void subTypeMustBelongToTheIssueType() {
        assertDoesNotThrow(() -> validator.validateMDMS(typed("INVERTER", "Other"), mdmsData));
        assertDoesNotThrow(() -> validator.validateMDMS(typed("Theft", "THEFT_BATTERY"), mdmsData));
        assertDoesNotThrow(() -> validator.validateMDMS(typed("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED"), mdmsData));
        assertDoesNotThrow(() -> validator.validateMDMS(typed("change over switch", "Other"), mdmsData));
        CustomException e = assertThrows(CustomException.class,
                () -> validator.validateMDMS(typed("BATTERY", "Other"), mdmsData));
        assertEquals("INVALID_SERVICECODE", e.getCode());
        assertThrows(CustomException.class, () -> validator.validateMDMS(typed("INVERTER", "Unknown"), mdmsData));
        assertThrows(CustomException.class, () -> validator.validateMDMS(typed("Shifting", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED"), mdmsData));
    }

    private static IncidentRequest typed(String incidentType, String incidentSubType) {
        IncidentRequest request = new IncidentRequest();
        request.setIncident(Incident.builder().incidentType(incidentType).incidentSubType(incidentSubType).build());
        return request;
    }

    private Map<String, String> firErrors(String type, String subType, List<Document> documents) {
        IncidentRequest request = typed(type, subType);
        request.setWorkflow(Workflow.builder().verificationDocuments(documents).build());
        Map<String, String> errorMap = new HashMap<>();
        validator.validateFirDocument(request, mdmsData, errorMap);
        return errorMap;
    }
}
