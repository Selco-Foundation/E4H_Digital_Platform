package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.util.IMUtils;
import org.egov.im.util.MDMSUtils;
import org.egov.im.util.VendorOrganisationUtil;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.im.web.models.workflow.ProcessInstance;
import org.egov.im.web.models.workflow.ProcessInstanceResponse;
import org.egov.im.web.models.workflow.State;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Collections;
import java.util.List;
import java.util.Map;

import static org.egov.im.util.IMConstants.*;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Covers who gets the ticket on the State SPOC's and Tech PoC's vendor actions: the previous vendor on
 * ASSIGN out of OUT_OF_SCOPE, OOS_SEND_BACK and OOW_SEND_BACK, and another organisation on ASSIGN_NEW_VENDOR.
 * <p>
 * U1 and U2 belong to vendor organisation ORG_A, U3 to ORG_B.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WorkflowServiceOutOfScopeAssignTest {

    private static final String TENANT_ID = "in";
    private static final String INCIDENT_ID = "IM-2026-000001";
    private static final String U1 = "uuid-user-1";
    private static final String U2 = "uuid-user-2";
    private static final String U3 = "uuid-user-3";
    private static final String ORG_A = "org-a";
    private static final String ORG_B = "org-b";

    @Mock
    private IMConfiguration imConfiguration;
    @Mock
    private ServiceRequestRepository repository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private MDMSUtils mdmsUtils;
    @Mock
    private SLAService slaService;
    @Mock
    private IMUtils imUtils;
    @Mock
    private VendorOrganisationUtil vendorOrganisationUtil;

    private final ObjectMapper mapper = new ObjectMapper();

    private WorkflowService workflowService;

    @BeforeEach
    void setUp() {
        when(imConfiguration.getWfHost()).thenReturn("http://workflow");
        when(imConfiguration.getWfProcessInstanceSearchPath()).thenReturn("/egov-wf/process/_search");
        workflowService = new WorkflowService(imConfiguration, repository, mapper, notificationService,
                mdmsUtils, slaService, null, imUtils, vendorOrganisationUtil);
    }

    @Test
    void issueFixedAssignGoesBackToThePreviousVendorWhateverTheClientSent() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));
        IncidentRequest request = request(ASSIGN, OUT_OF_SCOPE, List.of(U3));

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U1), request.getWorkflow().getAssignes());
        verify(vendorOrganisationUtil, never()).getOrganisationIdsByUserUuids(any(), anyString(), any());
    }

    @Test
    void spocSendBackGoesToTheMostRecentVendor() {
        // U1 held it, then U3 after ASSIGN_NEW_VENDOR; the send-back returns it to U3.
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L),
                processInstance(ASSIGN_NEW_VENDOR, PENDINGATVENDOR, U3, null, 3_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U3, 4_000L));
        IncidentRequest request = request(OOS_SEND_BACK, OUT_OF_SCOPE, null);

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U3), request.getWorkflow().getAssignes());
    }

    @Test
    void spocSendBackWorksForAnRmsTicketToo() {
        givenWorkflowHistory(
                processInstance(ASSIGN, RMS_DEVICE_PENDINGRESOLUTION, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));
        IncidentRequest request = request(OOS_SEND_BACK, OUT_OF_SCOPE, null);

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U1), request.getWorkflow().getAssignes());
    }

    @Test
    void techPocSendBackFallsBackOnTheVendorWhoSubmittedOutOfWarranty() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, null, null, 1_000L),
                processInstance(OUT_OF_WARRANTY_ACTION, OUT_OF_WARRANTY_PENDING_TECH_POC, null, U2, 2_000L));
        IncidentRequest request = request(OOW_SEND_BACK, OUT_OF_WARRANTY_PENDING_TECH_POC, null);

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U2), request.getWorkflow().getAssignes());
    }

    @Test
    void techPocSendBackAfterAResubmissionUsesTheVendorWhoHeldTheSentBackTicket() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(OUT_OF_WARRANTY_ACTION, OUT_OF_WARRANTY_PENDING_TECH_POC, null, U1, 2_000L),
                processInstance(OOW_SEND_BACK, PENDING_RESOLUTION_SENT_BACK, U2, null, 3_000L),
                processInstance(OUT_OF_WARRANTY_ACTION, OUT_OF_WARRANTY_PENDING_TECH_POC, null, U2, 4_000L));
        IncidentRequest request = request(OOW_SEND_BACK, OUT_OF_WARRANTY_PENDING_TECH_POC, null);

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U2), request.getWorkflow().getAssignes());
    }

    @Test
    void returningToTheVendorIsRefusedWhenNoVendorWorkedTheTicket() {
        givenWorkflowHistory();

        CustomException e = assertThrows(CustomException.class,
                () -> workflowService.resolveVendorAssignee(request(OOS_SEND_BACK, OUT_OF_SCOPE, null)));
        assertEquals(PREVIOUS_VENDOR_NOT_FOUND, e.getCode());
    }

    @Test
    void assignNewVendorNeedsAVendor() {
        CustomException e = assertThrows(CustomException.class,
                () -> workflowService.resolveVendorAssignee(request(ASSIGN_NEW_VENDOR, OUT_OF_SCOPE, Collections.emptyList())));
        assertEquals(NEW_VENDOR_REQUIRED, e.getCode());
    }

    @Test
    void assignNewVendorRefusesTheSameUserWithoutAskingVendorRegistry() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));

        CustomException e = assertThrows(CustomException.class,
                () -> workflowService.resolveVendorAssignee(request(ASSIGN_NEW_VENDOR, OUT_OF_SCOPE, List.of(U1))));
        assertEquals(SAME_VENDOR_ORGANISATION, e.getCode());
        verify(vendorOrganisationUtil, never()).getOrganisationIdsByUserUuids(any(), anyString(), any());
    }

    @Test
    void assignNewVendorRefusesAnotherUserOfTheSameVendor() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));
        givenOrganisations(Map.of(U1, ORG_A, U2, ORG_A));

        CustomException e = assertThrows(CustomException.class,
                () -> workflowService.resolveVendorAssignee(request(ASSIGN_NEW_VENDOR, OUT_OF_SCOPE, List.of(U2))));
        assertEquals(SAME_VENDOR_ORGANISATION, e.getCode());
    }

    @Test
    void assignNewVendorAcceptsAnotherVendorAndKeepsTheChoice() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));
        givenOrganisations(Map.of(U1, ORG_A, U3, ORG_B));
        IncidentRequest request = request(ASSIGN_NEW_VENDOR, OUT_OF_SCOPE, List.of(U3));

        assertDoesNotThrow(() -> workflowService.resolveVendorAssignee(request));
        assertEquals(List.of(U3), request.getWorkflow().getAssignes());
    }

    @Test
    void assignNewVendorGoesAheadWhenVendorRegistryCannotResolveTheOrganisations() {
        givenWorkflowHistory(
                processInstance(ASSIGN, PENDINGATVENDOR, U1, null, 1_000L),
                processInstance(MARK_OUT_OF_SCOPE_ACTION, OUT_OF_SCOPE, null, U1, 2_000L));
        givenOrganisations(Collections.emptyMap());

        assertDoesNotThrow(() -> workflowService.resolveVendorAssignee(request(ASSIGN_NEW_VENDOR, OUT_OF_SCOPE, List.of(U3))));
    }

    @Test
    void otherActionsAreLeftAlone() {
        IncidentRequest request = request(ASSIGN, PENDINGFORASSIGNMENT, List.of(U3));

        workflowService.resolveVendorAssignee(request);

        assertEquals(List.of(U3), request.getWorkflow().getAssignes());
        verify(repository, never()).fetchResult(any(), any());
    }

    /* helpers */

    private IncidentRequest request(String action, String applicationStatus, List<String> assignes) {
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().build())
                .incident(Incident.builder()
                        .incidentId(INCIDENT_ID)
                        .tenantId(TENANT_ID)
                        .applicationStatus(applicationStatus)
                        .build())
                .workflow(Workflow.builder()
                        .action(action)
                        .assignes(assignes)
                        .build())
                .build();
    }

    private void givenWorkflowHistory(ProcessInstance... processInstances) {
        ProcessInstanceResponse response = ProcessInstanceResponse.builder()
                .processInstances(List.of(processInstances))
                .build();
        when(repository.fetchResult(any(), any())).thenReturn(mapper.convertValue(response, Map.class));
    }

    private void givenOrganisations(Map<String, String> organisationIdsByUserUuid) {
        when(vendorOrganisationUtil.getOrganisationIdsByUserUuids(any(), anyString(), any()))
                .thenReturn(organisationIdsByUserUuid);
    }

    private ProcessInstance processInstance(String action, String applicationStatus, String assigneeUuid,
                                            String assignerUuid, long lastModifiedTime) {
        ProcessInstance processInstance = ProcessInstance.builder()
                .businessId(INCIDENT_ID)
                .tenantId(TENANT_ID)
                .action(action)
                .state(State.builder().state(applicationStatus).applicationStatus(applicationStatus).build())
                .auditDetails(AuditDetails.builder().lastModifiedTime(lastModifiedTime).createdTime(lastModifiedTime).build())
                .build();
        if (assigneeUuid != null) {
            User assignee = new User();
            assignee.setUuid(assigneeUuid);
            processInstance.setAssignes(List.of(assignee));
        }
        if (assignerUuid != null) {
            User assigner = new User();
            assigner.setUuid(assignerUuid);
            processInstance.setAssigner(assigner);
        }
        return processInstance;
    }
}
