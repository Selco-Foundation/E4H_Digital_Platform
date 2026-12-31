package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityAssignmentRepository;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.enrichment.ActivityEnrichment;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.common.contract.models.AuditDetails;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.egov.activity.util.ActivityConstants.APPROVED_BY_QC_SPOC;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class InstallationReportDownloadTest {

    private static final RequestInfo REQUEST_INFO = new RequestInfo();

    private ActivityValidator activityValidator;
    private FacilityWorkflowService workflowService;
    private ActivityConfiguration config;
    private ActivityService service;

    @BeforeEach
    void setUp() {
        activityValidator = mock(ActivityValidator.class);
        workflowService = mock(FacilityWorkflowService.class);
        config = new ActivityConfiguration();
        config.setTenantId("in");
        config.setMaxLimit(2);
        config.setInstallationReportDownloadMax(500);
        service = spy(new ActivityService(mock(ActivityFacilityRepository.class), mock(ActivityEnrichment.class), config,
                activityValidator, mock(Producer.class), workflowService, mock(ActivityServiceUtil.class),
                mock(ServiceRequestRepository.class), mock(JdbcTemplate.class), mock(ActivityFacilityUsersService.class),
                new ObjectMapper(), mock(ActivityAssignmentRepository.class), mock(BoundaryUtil.class),
                mock(AmcSchedulerService.class), mock(ActivityAnalyticsService.class), mock(BomPdfService.class),
                mock(ActivityFacilityUserFanoutService.class), mock(ReviewerActionGuard.class),
                mock(ReportVersionService.class)));
    }

    @Test
    void criteriaMapsEveryFilter() {
        when(activityValidator.getFieldPlanIdsByProjectIds(REQUEST_INFO, List.of("p1", "p2"), "in"))
                .thenReturn(List.of("fp1", "fp2", "fp3"));

        ActivityFacilitySearchCriteria criteria = service.buildApprovedInstallationReportCriteria(
                request(100L, 200L, List.of("p1", " p2 ", "p1", ""), List.of("India_Karnataka_Tumkur")), "in");

        assertEquals(List.of(APPROVED_BY_QC_SPOC), criteria.getStatuses());
        assertEquals(List.of("fp1", "fp2", "fp3"), criteria.getFieldPlanId());
        assertEquals(List.of("India_Karnataka_Tumkur"), criteria.getBoundaryCodes());
        assertEquals(100L, criteria.getCompletedFrom());
        assertEquals(200L, criteria.getCompletedTo());
        assertEquals("in", criteria.getTenantId());
    }

    @Test
    void noFilterStillMeansApprovedOnly() {
        ActivityFacilitySearchCriteria criteria = service.buildApprovedInstallationReportCriteria(
                InstallationReportFilterRequest.builder().requestInfo(REQUEST_INFO).build(), "in");

        assertEquals(List.of(APPROVED_BY_QC_SPOC), criteria.getStatuses());
        assertNull(criteria.getFieldPlanId());
        assertNull(criteria.getBoundaryCodes());
        assertNull(criteria.getCompletedFrom());
        verifyNoInteractions(activityValidator);
    }

    @Test
    void projectsWithoutPlanCountZeroWithoutSearching() {
        when(activityValidator.getFieldPlanIdsByProjectIds(any(), anyList(), anyString())).thenReturn(List.of());

        assertEquals(0, service.countApprovedInstallationReports(request(null, null, List.of("p1"), null), null));
        verify(service, never()).countAllFacilityActivities(any(), any(), any(), any());
    }

    @Test
    void invertedRangeIsRejected() {
        CustomException e = assertThrows(CustomException.class,
                () -> service.countApprovedInstallationReports(request(200L, 100L, null, null), "in"));
        assertEquals("INVALID_DATE_RANGE", e.getCode());
    }

    @Test
    void downloadListsReportsPageByPageAndCountsMissingOnes() {
        doReturn(3).when(service).countAllFacilityActivities(any(), eq("in"), isNull(), eq(false));
        doReturn(List.of(activityFacility("af1", 10L), activityFacility("af2", 20L)))
                .when(service).searchActivityFacility(any(), eq(2), eq(0), eq("in"), eq(false), isNull());
        doReturn(List.of(activityFacility("af3", 30L)))
                .when(service).searchActivityFacility(any(), eq(2), eq(2), eq("in"), eq(false), isNull());
        when(workflowService.getProcessInstanceById(eq("af1"), any(), any(), any())).thenReturn(withReport("fs-1"));
        when(workflowService.getProcessInstanceById(eq("af2"), any(), any(), any())).thenReturn(List.of());
        when(workflowService.getProcessInstanceById(eq("af3"), any(), any(), any())).thenReturn(withReport("fs-3"));

        InstallationReportDownloadResponse response = service.downloadApprovedInstallationReports(
                request(null, null, null, null), "in");

        assertEquals(3, response.getTotalCount());
        assertEquals(1, response.getMissingReportCount());
        assertFalse(response.isTruncated());
        assertEquals(List.of("af1", "af3"), response.getReports().stream().map(InstallationReportDownloadItem::getActivityFacilityId).toList());
        InstallationReportDownloadItem first = response.getReports().get(0);
        assertEquals("fs-1", first.getFilestoreId());
        assertEquals("Facility af1", first.getFacilityName());
        assertEquals(10L, first.getApprovedAt());
    }

    @Test
    void downloadStopsAtTheConfiguredMaximum() {
        config.setInstallationReportDownloadMax(2);
        doReturn(5).when(service).countAllFacilityActivities(any(), any(), any(), any());
        doReturn(List.of(activityFacility("af1", 10L), activityFacility("af2", 20L)))
                .when(service).searchActivityFacility(any(), eq(2), eq(0), any(), any(), any());
        when(workflowService.getProcessInstanceById(any(), any(), any(), any())).thenReturn(withReport("fs"));

        InstallationReportDownloadResponse response = service.downloadApprovedInstallationReports(
                request(null, null, null, null), "in");

        assertEquals(2, response.getReports().size());
        assertTrue(response.isTruncated());
        verify(service, times(1)).searchActivityFacility(any(), anyInt(), anyInt(), any(), any(), any());
    }

    private static InstallationReportFilterRequest request(Long from, Long to, List<String> projectIds, List<String> districtCodes) {
        return InstallationReportFilterRequest.builder()
                .requestInfo(REQUEST_INFO)
                .criteria(InstallationReportFilterCriteria.builder()
                        .approvedFrom(from).approvedTo(to).projectIds(projectIds).districtCodes(districtCodes).build())
                .build();
    }

    private static ActivityFacility activityFacility(String id, Long completedAt) {
        Facility facility = new Facility();
        facility.setFacilityName("Facility " + id);
        ActivityFacility activityFacility = new ActivityFacility();
        activityFacility.setId(id);
        activityFacility.setTenantId("in");
        activityFacility.setCompletedAt(completedAt);
        activityFacility.setFacility(facility);
        return activityFacility;
    }

    private static List<ProcessInstance> withReport(String fileStoreId) {
        Document document = Document.builder().documentType("INSTALLATION_REPORT_BOM").fileStoreId(fileStoreId).build();
        return List.of(ProcessInstance.builder()
                .documents(List.of(document))
                .auditDetails(AuditDetails.builder().createdTime(1L).build())
                .build());
    }
}
