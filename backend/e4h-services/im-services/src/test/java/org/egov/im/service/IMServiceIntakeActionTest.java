package org.egov.im.service;

import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.junit.jupiter.api.Test;

import static org.egov.im.util.IMConstants.APPLY;
import static org.egov.im.util.IMConstants.APPLY_RMS_DEVICE;
import static org.egov.im.util.IMConstants.APPLY_THEFT;
import static org.junit.jupiter.api.Assertions.assertEquals;

/** #3376: the RMS Device flow is chosen by the ticket's type, whoever raised it and whatever the client sent. */
class IMServiceIntakeActionTest {

    @Test
    void anRmsDeviceTicketStartsWithApplyRmsDevice() {
        IncidentRequest request = request("RMS Device", APPLY);

        IMService.applyIntakeAction(request);

        assertEquals(APPLY_RMS_DEVICE, request.getWorkflow().getAction());
    }

    @Test
    void theTypeIsMatchedWithoutCaseOrPadding() {
        IncidentRequest request = request(" rms device ", APPLY);

        IMService.applyIntakeAction(request);

        assertEquals(APPLY_RMS_DEVICE, request.getWorkflow().getAction());
    }

    @Test
    void aMissingWorkflowIsCreated() {
        IncidentRequest request = request("RMS Device", null);
        request.setWorkflow(null);

        IMService.applyIntakeAction(request);

        assertEquals(APPLY_RMS_DEVICE, request.getWorkflow().getAction());
    }

    @Test
    void otherTypesKeepTheirAction() {
        IncidentRequest panel = request("Panel", APPLY);
        IncidentRequest theft = request("Theft", APPLY_THEFT);

        IMService.applyIntakeAction(panel);
        IMService.applyIntakeAction(theft);

        assertEquals(APPLY, panel.getWorkflow().getAction());
        assertEquals(APPLY_THEFT, theft.getWorkflow().getAction());
    }

    private static IncidentRequest request(String incidentType, String action) {
        return IncidentRequest.builder()
                .incident(Incident.builder().incidentType(incidentType).build())
                .workflow(Workflow.builder().action(action).build())
                .build();
    }
}
