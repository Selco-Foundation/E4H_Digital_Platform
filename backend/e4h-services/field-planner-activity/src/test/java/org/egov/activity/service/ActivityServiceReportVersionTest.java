package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityAssignmentRepository;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.enrichment.ActivityEnrichment;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.Activity;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.BillOfMaterial;
import org.egov.activity.web.models.Document;
import org.egov.activity.web.models.FacilityWorkflowRequest;
import org.egov.activity.web.models.ProcessInstance;
import org.egov.activity.web.models.Workflow;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.contract.workflow.State;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** When a workflow update records a version of the installation report. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ActivityServiceReportVersionTest {

    @Mock private ActivityConfiguration config;
    @Mock private FacilityWorkflowService workflowService;
    @Mock private BomPdfService bomPdfService;
    @Mock private ReportVersionService reportVersionService;

    private final ActivityFacilityReportVersion snapshot = new ActivityFacilityReportVersion();
    private final ProcessInstance transitioned = ProcessInstance.builder().id("pi-1")
            .state(State.builder().state("SUBMITTED_BY_SUPERVISOR").build()).build();
    /** Types of the workflow documents at the time the snapshot was taken. */
    private final List<String> snapshotDocumentTypes = new ArrayList<>();
    private ActivityService service;

    @BeforeEach
    void setUp() {
        when(config.getTenantId()).thenReturn("in");
        when(config.getMaxLimit()).thenReturn(100);
        when(config.getDefaultOffset()).thenReturn(0);
        ActivityFacilityRepository facilityRepository = mock(ActivityFacilityRepository.class);
        when(facilityRepository.getActivityObject(any())).thenReturn(Activity.builder().id("act1").build());
        service = spy(new ActivityService(facilityRepository, mock(ActivityEnrichment.class), config,
                mock(ActivityValidator.class), mock(Producer.class), workflowService, mock(ActivityServiceUtil.class),
                mock(ServiceRequestRepository.class), mock(JdbcTemplate.class), mock(ActivityFacilityUsersService.class),
                new ObjectMapper(), mock(ActivityAssignmentRepository.class), mock(BoundaryUtil.class),
                mock(AmcSchedulerService.class), mock(ActivityAnalyticsService.class), bomPdfService,
                mock(ActivityFacilityUserFanoutService.class), mock(ReviewerActionGuard.class), reportVersionService));
        doReturn(List.of(ActivityFacility.builder().id("af1").tenantId("in").activityId("act1").build())).when(service)
                .searchActivityFacility(any(), anyInt(), anyInt(), anyString(), anyBoolean(), isNull(), anyBoolean());
        when(bomPdfService.generateInstallationReport(any(), any(), any()))
                .thenReturn(new InstallationReportPdf("fs-pdf", new BillOfMaterial(), List.of()));
        when(reportVersionService.buildSnapshot(any(), any(), anyString(), any(), any())).thenAnswer(call -> {
            List<Document> documents = call.getArgument(4);
            documents.forEach(document -> snapshotDocumentTypes.add(document.getDocumentType()));
            return snapshot;
        });
    }

    private static FacilityWorkflowRequest request(String action) {
        Workflow workflow = new Workflow();
        workflow.setAction(action);
        workflow.setDocuments(new ArrayList<>(List.of(
                Document.builder().documentType("INSTALLATION_REPORT_BOM").fileStoreId("stale").build(),
                Document.builder().documentType("INSTALLATION_IMAGE-1").fileStoreId("fs-1").build())));
        return FacilityWorkflowRequest.builder().activityFacilityId("af1").workflow(workflow)
                .requestInfo(RequestInfo.builder().userInfo(User.builder().uuid("u1").build()).build()).build();
    }

    private void transitionSucceeds() {
        when(workflowService.transitionWorkflow(any(), anyString(), any(), any(), any())).thenReturn(transitioned);
    }

    @Test
    @DisplayName("should snapshot before the transition and publish after it, without the generated PDF")
    void submissionCreatesVersion() throws Exception {
        transitionSucceeds();

        service.updateFacilityWorkflow(request("SUBMIT_REPORT_B"));

        InOrder order = inOrder(reportVersionService, workflowService);
        order.verify(reportVersionService).buildSnapshot(any(), any(), eq("SUBMIT_REPORT_B"), any(), any());
        order.verify(workflowService).transitionWorkflow(any(), eq("SUBMIT_REPORT_B"), any(), any(), any());
        order.verify(reportVersionService).publish(snapshot, transitioned);
        assertEquals(List.of("INSTALLATION_IMAGE-1"), snapshotDocumentTypes);
    }

    @Test
    @DisplayName("should create no version when the transition fails")
    void failedTransitionCreatesNoVersion() {
        when(workflowService.transitionWorkflow(any(), anyString(), any(), any(), any()))
                .thenThrow(new IllegalStateException("workflow down"));

        CustomException error = assertThrows(CustomException.class,
                () -> service.updateFacilityWorkflow(request("SUBMIT_REPORT_A")));

        assertEquals("WORKFLOW_TRANSITION_FAILED", error.getCode());
        verify(reportVersionService, never()).publish(any(), any());
    }

    @Test
    @DisplayName("should not snapshot on an action that is not a submission")
    void otherActionsCreateNoVersion() throws Exception {
        transitionSucceeds();

        service.updateFacilityWorkflow(request("REJECT_AND_ASSIGN_FOR_FIELD_QC"));

        verify(reportVersionService, never()).buildSnapshot(any(), any(), any(), any(), any());
        verify(reportVersionService).publish(null, transitioned);
    }
}
