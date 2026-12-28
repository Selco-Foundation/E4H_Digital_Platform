package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Priority;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Covers which priority BusinessService a ticket uses: its own once in the workflow, else its priority's. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkflowServiceBusinessServiceTest {

    private static final String TENANT_ID = "in";
    private static final String INCIDENT_ID = "IM-2026-000001";

    @Mock
    private IMConfiguration imConfiguration;
    @Mock
    private ServiceRequestRepository repository;

    private WorkflowService workflowService;

    @BeforeEach
    void setUp() {
        when(imConfiguration.getWfHost()).thenReturn("http://wf");
        when(imConfiguration.getWfProcessInstanceSearchPath()).thenReturn("/process/_search");
        when(imConfiguration.getWfBusinessServiceSearchPath()).thenReturn("/businessservice/_search");
        workflowService = new WorkflowService(imConfiguration, repository, new ObjectMapper(),
                null, null, null, null, null, null);
    }

    @Test
    void openTicketKeepsItsBusinessServiceWhenThePriorityChanged() {
        givenTicketOn(IM_BUSINESSSERVICE_HIGH);

        assertEquals(IM_BUSINESSSERVICE_HIGH, businessServiceFor(INCIDENT_ID, Priority.MEDIUM));
    }

    @Test
    void newTicketUsesItsPriority() {
        givenTicketOn(null);

        assertEquals(IM_BUSINESSSERVICE_MEDIUM, businessServiceFor(INCIDENT_ID, Priority.MEDIUM));
        assertEquals(IM_BUSINESSSERVICE_LOW, businessServiceFor(null, Priority.LOW));
    }

    @Test
    void legacyTicketOnTheSingleServiceUsesItsPriority() {
        givenTicketOn(IM_BUSINESSSERVICE);

        assertEquals(IM_BUSINESSSERVICE_MEDIUM, businessServiceFor(INCIDENT_ID, Priority.MEDIUM));
    }

    @Test
    void latestProcessInstanceIsStillRequiredWhereItWas() {
        givenTicketOn(null);

        CustomException e = assertThrows(CustomException.class,
                () -> workflowService.getLatestProcessInstance(TENANT_ID, INCIDENT_ID, new RequestInfo()));
        assertEquals("WORKFLOW_NOT_FOUND", e.getCode());
    }

    /** Answers the process search with a ticket on the given service, and the service search with the one asked for. */
    private void givenTicketOn(String businessService) {
        when(repository.fetchResult(any(StringBuilder.class), any())).thenAnswer(call -> {
            String url = call.getArgument(0).toString();
            if (url.contains("/process/")) {
                return Map.of("ProcessInstances", businessService == null ? List.of()
                        : List.of(Map.of("businessId", INCIDENT_ID, "businessService", businessService)));
            }
            String asked = url.replaceAll(".*businessServices=([^&]*).*", "$1");
            return Map.of("BusinessServices", List.of(Map.of("businessService", asked)));
        });
    }

    private String businessServiceFor(String incidentId, Priority priority) {
        IncidentRequest request = IncidentRequest.builder().requestInfo(new RequestInfo())
                .incident(Incident.builder().tenantId(TENANT_ID).incidentId(incidentId).build()).build();
        return workflowService.getBusinessService(request, priority).getBusinessService();
    }
}
