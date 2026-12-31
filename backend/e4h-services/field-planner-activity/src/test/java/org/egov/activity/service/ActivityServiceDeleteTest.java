package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityAssignmentRepository;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.enrichment.ActivityEnrichment;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.ActivityFacilityBulkRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Deleting activity facilities: what removing a facility from a scheduled installation plan relies on.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ActivityServiceDeleteTest {

    private static final String DELETE_TOPIC = "delete-activity-facility";

    @Mock private ActivityFacilityRepository activityFacilityRepository;
    @Mock private ActivityEnrichment enrichment;
    @Mock private ActivityConfiguration config;
    @Mock private ActivityValidator validator;
    @Mock private Producer producer;
    @Mock private FacilityWorkflowService workflowService;
    @Mock private ActivityServiceUtil serviceUtil;
    @Mock private ServiceRequestRepository serviceRequestRepository;
    @Mock private JdbcTemplate jdbcTemplate;
    @Mock private ActivityFacilityUsersService facilityUsersService;
    @Mock private ActivityAssignmentRepository assignmentRepository;
    @Mock private BoundaryUtil boundaryUtil;
    @Mock private AmcSchedulerService amcSchedulerService;
    @Mock private ActivityAnalyticsService analyticsService;
    @Mock private BomPdfService bomPdfService;
    @Mock private ActivityFacilityUserFanoutService fanoutService;
    @Mock private ReviewerActionGuard reviewerActionGuard;
    @Mock private ReportVersionService reportVersionService;

    private ActivityService service;

    @BeforeEach
    void setUp() {
        when(config.getTenantId()).thenReturn("in");
        when(config.getMaxLimit()).thenReturn(100);
        when(config.getDefaultOffset()).thenReturn(0);
        when(config.getDeleteActivityFacilityTopic()).thenReturn(DELETE_TOPIC);
        service = spy(new ActivityService(activityFacilityRepository, enrichment, config, validator, producer,
                workflowService, serviceUtil, serviceRequestRepository, jdbcTemplate, facilityUsersService,
                new ObjectMapper(), assignmentRepository, boundaryUtil, amcSchedulerService, analyticsService,
                bomPdfService, fanoutService, reviewerActionGuard, reportVersionService));
    }

    private static ActivityFacility stored(String id, String status) {
        return ActivityFacility.builder().id(id).facilityId("F-" + id).tenantId("in").status(status).build();
    }

    private void storedRows(ActivityFacility... rows) {
        doReturn(Arrays.asList(rows)).when(service).searchActivityFacility(any(), anyInt(), anyInt(), anyString(),
                anyBoolean(), isNull(), anyBoolean());
    }

    private static ActivityFacilityBulkRequest deleteRequest(String... ids) {
        return ActivityFacilityBulkRequest.builder()
                .requestInfo(new RequestInfo())
                .activityFacilities(Arrays.stream(ids)
                        .map(id -> ActivityFacility.builder().id(id).tenantId("in").build())
                        .collect(java.util.stream.Collectors.toList()))
                .build();
    }

    @Test
    @DisplayName("should delete facilities not yet submitted - SCHEDULED or assigned to staff/supervisor - publishing once")
    void deletesRemovableRowsWithOnePush() throws Exception {
        storedRows(stored("af-1", "SCHEDULED"), stored("af-2", "ASSIGNED_TO_FIELD_STAFF"),
                stored("af-3", "ASSIGNED_TO_FIELD_SUPERVISOR"));

        List<ActivityFacility> deleted = service.delete(deleteRequest("af-1", "af-2", "af-3"));

        assertTrue(deleted.stream().allMatch(ActivityFacility::getIsDeleted));
        // Pushing inside the loop published the whole N-row request N times.
        verify(producer, times(1)).push(eq(DELETE_TOPIC), any());
        verify(facilityUsersService).softDeleteByActivityFacilityIds(any(), eq(List.of("af-1", "af-2", "af-3")), eq("in"));
    }

    @Test
    @DisplayName("should refuse, and delete nothing, once any facility's installation has started")
    void refusesWhenInstallationStarted() throws Exception {
        storedRows(stored("af-1", "SCHEDULED"), stored("af-2", "SUBMITTED_BY_FIELD_STAFF"));

        CustomException e = assertThrows(CustomException.class, () -> service.delete(deleteRequest("af-1", "af-2")));

        assertEquals("ACTIVITY_FACILITY_DELETE_NOT_ALLOWED", e.getCode());
        // Checked before anything is pushed, so af-1 is not removed on its own either.
        verify(producer, never()).push(anyString(), any());
        verify(facilityUsersService, never()).softDeleteByActivityFacilityIds(any(), any(), any());
    }

    @Test
    @DisplayName("should report an unknown id instead of swallowing it")
    void reportsUnknownId() {
        storedRows(stored("af-1", "SCHEDULED"));

        CustomException e = assertThrows(CustomException.class, () -> service.delete(deleteRequest("af-1", "af-missing")));

        assertEquals("ACTIVITY_FACILITY_DELETE", e.getCode());
        verify(producer, never()).push(anyString(), any());
    }

    @Test
    @DisplayName("should still delete the facility if its user rows cannot be removed")
    void userRowCleanupFailureDoesNotFailDelete() throws Exception {
        storedRows(stored("af-1", "SCHEDULED"));
        doThrow(new RuntimeException("db down")).when(facilityUsersService)
                .softDeleteByActivityFacilityIds(any(), any(), any());

        service.delete(deleteRequest("af-1"));

        verify(producer, times(1)).push(eq(DELETE_TOPIC), any());
    }
}
