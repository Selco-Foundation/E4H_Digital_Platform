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
import org.egov.activity.web.models.ActivityFacilityBulkRequest;
import org.egov.activity.web.models.ActivityFacilityUser;
import org.egov.activity.web.models.ActivityFacilityUserBulkRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Creating activity facilities when a facility removed from a scheduled installation plan is linked to it
 * again: its soft-deleted row is brought back instead of inserting a duplicate the unique index refuses.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ActivityServiceCreateFacilityTest {

    private static final String CREATE_TOPIC = "save-activity-facility-topic";
    private static final String DELETE_TOPIC = "delete-activity-facility";
    private static final String PLAN_ID = "FP-1";
    private static final String ACTIVITY_CODE = "INS";
    private static final String ACTIVITY_UUID = "act-uuid";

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
        when(config.getCreateActivityFacilityTopic()).thenReturn(CREATE_TOPIC);
        when(config.getDeleteActivityFacilityTopic()).thenReturn(DELETE_TOPIC);
        when(config.getCreateActivityFacilityBatchMaxBytes()).thenReturn(1_000_000);
        when(activityFacilityRepository.getActivitiesByCodes(any()))
                .thenReturn(List.of(Activity.builder().id(ACTIVITY_UUID).code(ACTIVITY_CODE).build()));
        // What the real create enrichment does that matters here: a new id and the activity uuid.
        doAnswer(invocation -> {
            ActivityFacility af = invocation.getArgument(0);
            af.setId("new-" + af.getFacilityId());
            af.setActivityId(ACTIVITY_UUID);
            af.setStatus("SCHEDULED");
            af.setIsDeleted(false);
            return null;
        }).when(enrichment).enrichActivityFacilityRequestOnCreate(any(ActivityFacility.class), any(), anyMap());
        service = new ActivityService(activityFacilityRepository, enrichment, config, validator, producer,
                workflowService, serviceUtil, serviceRequestRepository, jdbcTemplate, facilityUsersService,
                new ObjectMapper(), assignmentRepository, boundaryUtil, amcSchedulerService, analyticsService,
                bomPdfService, fanoutService, reviewerActionGuard, reportVersionService);
    }

    private static ActivityFacility requested(String facilityId) {
        return ActivityFacility.builder().tenantId("in").fieldPlanId(PLAN_ID).facilityId(facilityId)
                .activityId(ACTIVITY_CODE)
                .fieldStaffUsers(List.of("staff-1"))
                .fieldSupervisorUsers(List.of("sup-1"))
                .reviewerUser(List.of("rev-1"))
                .additionalDetails(Map.of("bom", "current"))
                .build();
    }

    private static ActivityFacility storedRow(String id, String facilityId, String status, boolean deleted) {
        return ActivityFacility.builder().id(id).tenantId("in").fieldPlanId(PLAN_ID).facilityId(facilityId)
                .activityId(ACTIVITY_UUID).status(status).isDeleted(deleted).build();
    }

    private void storedRows(ActivityFacility... rows) {
        when(activityFacilityRepository.getActivitiesFacilityUnscoped(any(), anyInt(), anyInt(), anyString(), eq(true), isNull()))
                .thenReturn(new ArrayList<>(Arrays.asList(rows)), new ArrayList<>());
    }

    private static ActivityFacilityBulkRequest createRequest(String... facilityIds) {
        return ActivityFacilityBulkRequest.builder()
                .requestInfo(new RequestInfo())
                .activityFacilities(Arrays.stream(facilityIds).map(ActivityServiceCreateFacilityTest::requested)
                        .collect(Collectors.toList()))
                .build();
    }

    private List<ActivityFacility> pushedTo(String topic) {
        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(producer).push(eq(topic), body.capture());
        return ((ActivityFacilityBulkRequest) body.getValue()).getActivityFacilities();
    }

    @Test
    @DisplayName("should revive a re-added facility's soft-deleted row and insert only the new one")
    void revivesSoftDeletedRowAndCreatesTheRest() throws Exception {
        storedRows(storedRow("af-9", "F9", "ASSIGNED_TO_FIELD_STAFF", true));

        service.createActivityFacility(createRequest("F2", "F9"));

        List<ActivityFacility> created = pushedTo(CREATE_TOPIC);
        assertEquals(List.of("F2"), created.stream().map(ActivityFacility::getFacilityId).toList());

        List<ActivityFacility> revived = pushedTo(DELETE_TOPIC);
        assertEquals(1, revived.size());
        ActivityFacility af9 = revived.get(0);
        assertEquals("af-9", af9.getId());
        assertEquals(ACTIVITY_UUID, af9.getActivityId());
        // Keeps the workflow state it had, so no workflow action has to be replayed.
        assertEquals("ASSIGNED_TO_FIELD_STAFF", af9.getStatus());
        assertFalse(af9.getIsDeleted());
        assertEquals(Map.of("bom", "current"), af9.getAdditionalDetails());
        verify(enrichment).enrichActivityFacilityRequestOnUpdate(eq(af9), any(), any());
    }

    @Test
    @DisplayName("should link the plan's current users to the revived row")
    void linksUsersToRevivedRow() throws Exception {
        storedRows(storedRow("af-9", "F9", "SCHEDULED", true));

        service.createActivityFacility(createRequest("F9"));

        ArgumentCaptor<ActivityFacilityUserBulkRequest> users = ArgumentCaptor.forClass(ActivityFacilityUserBulkRequest.class);
        verify(facilityUsersService).createMissingActivityFacilityUsers(users.capture());
        List<ActivityFacilityUser> linked = users.getValue().getActivityFacilityUsers();
        assertEquals(List.of("rev-1", "staff-1", "sup-1"), linked.stream().map(ActivityFacilityUser::getUserId).toList());
        // On the old row's id: its user rows were soft-deleted with it, so these are fresh links.
        assertEquals(List.of("af-9", "af-9", "af-9"), linked.stream().map(ActivityFacilityUser::getActivityFacilityId).toList());
        verify(producer, never()).push(eq(CREATE_TOPIC), any());
    }

    @Test
    @DisplayName("should not revive a live row's facility or rows of another plan")
    void createsWhenNoSoftDeletedRowMatches() throws Exception {
        // Live row for F1 (not deleted) and a deleted row of F2 on another plan: neither is a match.
        ActivityFacility otherPlan = storedRow("af-x", "F2", "SCHEDULED", true);
        otherPlan.setFieldPlanId("FP-OTHER");
        storedRows(storedRow("af-1", "F1", "SCHEDULED", false), otherPlan);

        service.createActivityFacility(createRequest("F2"));

        assertEquals(List.of("new-F2"), pushedTo(CREATE_TOPIC).stream().map(ActivityFacility::getId).toList());
        verify(producer, never()).push(eq(DELETE_TOPIC), any());
    }
}
