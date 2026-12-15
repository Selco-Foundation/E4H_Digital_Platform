package org.egov.field_planner.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.models.core.SearchResponse;
import org.egov.common.producer.Producer;
import org.egov.field_planner.config.FieldPlannerConfiguration;
import org.egov.field_planner.repository.FieldPlannerRepository;
import org.egov.field_planner.service.enrichment.FieldPlannerEnrichment;
import org.egov.field_planner.util.FieldPlannerServiceUtil;
import org.egov.field_planner.util.MDMSUtils;
import org.egov.field_planner.validator.FieldPlannerValidator;
import org.egov.field_planner.web.models.ActivityAssignment;
import org.egov.field_planner.web.models.ActivityAssignmentResponse;
import org.egov.field_planner.web.models.ActivityFacility;
import org.egov.field_planner.web.models.ActivityFacilityBulkRequest;
import org.egov.field_planner.web.models.FieldPlan;
import org.egov.field_planner.web.models.FieldPlanFacility;
import org.egov.field_planner.web.models.FieldPlanRequest;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.egov.field_planner.util.FieldPlannerConstants.FIELD_STAFF_ROLE;
import static org.egov.field_planner.util.FieldPlannerConstants.FIELD_SUPERVISOR_ROLE;
import static org.egov.field_planner.util.FieldPlannerConstants.INSTALLATION_REVIEWER_ROLE;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Saving an installation plan as SCHEDULED - both the first scheduling and re-sending SCHEDULED for a
 * plan edited after it (facilities added or removed) - creates activity facilities only for linked
 * facilities that have none yet.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class FieldPlannerServiceScheduledUpdateTest {

    private static final String ACTIVITY_HOST = "http://activity";
    private static final String ASSIGNMENT_SEARCH_URL = "/assignment/_search";
    private static final String ASSIGNMENT_UPDATE_URL = "/assignment/_update";
    private static final String ACTIVITY_FACILITY_CREATE_URL = "/activities/_assign-staff";
    private static final String ACTIVITY_FACILITY_SEARCH_URL = "/activities/_search";
    private static final String UPDATE_TOPIC = "update-field-plan";
    private static final String PLAN_ID = "FP-1";

    @Mock private FieldPlannerValidator validator;
    @Mock private FieldPlannerRepository fieldPlannerRepository;
    @Mock private Producer producer;
    @Mock private FieldPlannerEnrichment enrichment;
    @Mock private FieldPlannerServiceUtil serviceUtil;
    @Mock private FieldPlannerConfiguration config;
    @Mock private MDMSUtils mdmsUtils;
    @Mock private ServiceRequestRepository serviceRequestRepository;
    @Mock private FieldPlannerFacilityService facilityService;
    @Mock private FieldPlanTemplateService templateService;
    @Mock private FieldPlannerAnalyticsService analyticsService;

    private FieldPlannerService service;

    @BeforeEach
    void setUp() throws Exception {
        service = new FieldPlannerService(fieldPlannerRepository, Collections.emptyList(), facilityService, validator,
                enrichment, config, producer, mdmsUtils, serviceUtil, serviceRequestRepository, templateService,
                analyticsService);
        ReflectionTestUtils.setField(service, "mapper", new ObjectMapper());

        when(config.getMaxLimit()).thenReturn(100);
        when(config.getDefaultOffset()).thenReturn(0);
        when(config.getUpdateFieldPlanTopic()).thenReturn(UPDATE_TOPIC);
        when(config.getFieldPlanActivityServiceHost()).thenReturn(ACTIVITY_HOST);
        when(config.getFieldPlanActivitySearchUrl()).thenReturn(ASSIGNMENT_SEARCH_URL);
        when(config.getFieldPlanActivityUpdateUrl()).thenReturn(ASSIGNMENT_UPDATE_URL);
        when(config.getFacilityActivityCreateUrl()).thenReturn(ACTIVITY_FACILITY_CREATE_URL);
        when(config.getFacilityActivitySearchUrl()).thenReturn(ACTIVITY_FACILITY_SEARCH_URL);
        when(config.getFacilityActivityCreateBatchSize()).thenReturn(50);
        when(config.getMdmsHost()).thenReturn("http://mdms");
        when(config.getMdmsV2SearchEndpoint()).thenReturn("/mdms-v2/v2/_search");
        when(templateService.search(any(), any(), any(), any(), any())).thenReturn(Collections.emptyList());

        assignments();
    }

    // ---------- fixtures ----------

    private static FieldPlan plan(String status) {
        Map<String, Object> geography = new HashMap<>(Map.of("state", "KA"));
        return FieldPlan.builder().id(PLAN_ID).tenantId("in").name("KA-INSTALL-2026").status(status)
                .startDate(1000L).endDate(2000L).geographyDetails(geography)
                .activities(new ArrayList<>(List.of(Map.of("code", "INSTALLATION")))).build();
    }

    /** The plan as stored, and a SCHEDULED save of it as the wizard sends it. */
    private FieldPlanRequest scheduledSaveOf(String storedStatus) {
        when(fieldPlannerRepository.getFieldPlans(any(), any(), any(), anyString(), anyBoolean(), isNull(), isNull(), isNull()))
                .thenReturn(new ArrayList<>(List.of(plan(storedStatus))));
        RequestInfo requestInfo = RequestInfo.builder().userInfo(User.builder().uuid("pm-1").tenantId("in").build()).build();
        return FieldPlanRequest.builder().requestInfo(requestInfo)
                .fieldPlans(new ArrayList<>(List.of(plan("SCHEDULED"))))
                .isCascadingFieldPlanDateUpdate(true)
                .build();
    }

    private void assignments() {
        List<ActivityAssignment> rows = new ArrayList<>();
        for (String role : List.of(INSTALLATION_REVIEWER_ROLE, FIELD_STAFF_ROLE, FIELD_SUPERVISOR_ROLE)) {
            // Already emailed: keeps the HRMS/email path out of these tests.
            rows.add(ActivityAssignment.builder().role(Map.of("code", role)).assignedTo("user-" + role)
                    .tenantId("in").isEmailSent(true).build());
        }
        when(serviceRequestRepository.fetchResult(urlContaining(ASSIGNMENT_SEARCH_URL), any()))
                .thenReturn(ActivityAssignmentResponse.builder().activityAssignment(rows).build());
    }

    private void linkedFacilities(String... facilityIds) throws Exception {
        List<FieldPlanFacility> rows = new ArrayList<>();
        for (String facilityId : facilityIds) {
            rows.add(FieldPlanFacility.builder().id("pf-" + facilityId).facilityId(facilityId).fieldPlanId(PLAN_ID).tenantId("in").build());
        }
        when(facilityService.search(any(), anyInt(), anyInt(), anyString(), any(), anyBoolean()))
                .thenReturn(SearchResponse.<FieldPlanFacility>builder().response(rows).totalCount((long) rows.size()).build());
    }

    /**
     * Activity facilities already on the plan, as the activity search answers: facility id -> whether
     * any of its rows is live. A false entry only shows up when deleted rows are included.
     */
    private void existingActivityFacilities(Map<String, Boolean> liveByFacilityId) {
        String[] live = liveByFacilityId.entrySet().stream().filter(Map.Entry::getValue).map(Map.Entry::getKey).toArray(String[]::new);
        String[] all = liveByFacilityId.keySet().toArray(String[]::new);
        searchAnswers(false, activityPage(live.length, live));
        searchAnswers(true, activityPage(all.length, all));
    }

    private void searchAnswers(boolean includeDeleted, Object firstPage, Object... morePages) {
        when(serviceRequestRepository.fetchResult(urlContaining(ACTIVITY_FACILITY_SEARCH_URL, "includeDeleted=" + includeDeleted), any()))
                .thenReturn(firstPage, morePages);
    }

    /** One activity-facility search page: the listed facility ids, out of totalCount rows overall. */
    private static Map<String, Object> activityPage(int totalCount, String... facilityIds) {
        List<Map<String, Object>> rows = new ArrayList<>();
        for (String facilityId : facilityIds) {
            rows.add(Map.of("activityFacility", Map.of("facilityId", facilityId)));
        }
        return Map.of("facility", rows, "totalCount", totalCount);
    }

    private static StringBuilder urlContaining(String... parts) {
        return argThat(url -> url != null && java.util.Arrays.stream(parts).allMatch(url.toString()::contains));
    }

    private List<ActivityFacility> createdActivityFacilities() {
        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(serviceRequestRepository).fetchResult(urlContaining(ACTIVITY_FACILITY_CREATE_URL), body.capture());
        return ((ActivityFacilityBulkRequest) body.getValue()).getActivityFacilities();
    }

    private void verifyNothingCreated() {
        verify(serviceRequestRepository, never()).fetchResult(urlContaining(ACTIVITY_FACILITY_CREATE_URL), any());
    }

    // ---------- tests ----------

    @Test
    @DisplayName("should create activity facilities only for facilities added to a scheduled plan")
    void rescheduleCreatesOnlyForAddedFacilities() throws Exception {
        linkedFacilities("F1", "F2");
        existingActivityFacilities(Map.of("F1", true));

        service.updateFieldPlan(scheduledSaveOf("SCHEDULED"));

        List<ActivityFacility> created = createdActivityFacilities();
        // Sending F1 again breaks the unique index on facility_activities and fails the whole
        // batch, F2 included - the reported "adding a facility does nothing".
        assertEquals(1, created.size());
        ActivityFacility af = created.get(0);
        assertEquals("F2", af.getFacilityId());
        assertEquals("INSTALLATION", af.getActivityId());
        assertEquals(List.of("user-" + INSTALLATION_REVIEWER_ROLE), af.getReviewerUser());
        assertEquals(List.of("user-" + FIELD_STAFF_ROLE), af.getFieldStaffUsers());
        assertEquals(List.of("user-" + FIELD_SUPERVISOR_ROLE), af.getFieldSupervisorUsers());
        verify(producer).push(eq(UPDATE_TOPIC), any());
    }

    @Test
    @DisplayName("should create nothing when a scheduled plan is saved again without new facilities")
    void rescheduleWithoutNewFacilitiesCreatesNothing() throws Exception {
        linkedFacilities("F1", "F2");
        existingActivityFacilities(Map.of("F1", true, "F2", true));

        service.updateFieldPlan(scheduledSaveOf("SCHEDULED"));

        verifyNothingCreated();
        verify(producer).push(eq(UPDATE_TOPIC), any());
    }

    @Test
    @DisplayName("should create activity facilities for every linked facility on first scheduling")
    void firstSchedulingCreatesForAll() throws Exception {
        linkedFacilities("F1", "F2");
        existingActivityFacilities(Map.of());

        service.updateFieldPlan(scheduledSaveOf("DRAFT"));

        assertEquals(List.of("F1", "F2"), createdActivityFacilities().stream()
                .map(ActivityFacility::getFacilityId).collect(Collectors.toList()));
    }

    @Test
    @DisplayName("should ignore a removed facility that stays unlinked")
    void removedAndUnlinkedFacilityIsIgnored() throws Exception {
        // F9 was removed: its row is soft-deleted and it is no longer linked.
        linkedFacilities("F1", "F2");
        existingActivityFacilities(Map.of("F1", true, "F9", false));

        service.updateFieldPlan(scheduledSaveOf("SCHEDULED"));

        assertEquals(List.of("F2"), createdActivityFacilities().stream()
                .map(ActivityFacility::getFacilityId).collect(Collectors.toList()));
    }

    @Test
    @DisplayName("should refuse, naming it, a facility linked again after being removed from the plan")
    void rejectsReAddedFacility() throws Exception {
        linkedFacilities("F1", "F2", "F9");
        existingActivityFacilities(Map.of("F1", true, "F9", false));

        CustomException e = assertThrows(CustomException.class, () -> service.updateFieldPlan(scheduledSaveOf("SCHEDULED")));

        // A CustomException, not a wrapped RuntimeException, so the UI shows this message.
        assertEquals("FIELDPLAN_FACILITY_READDED", e.getCode());
        assertTrue(e.getMessage().contains("F9"));
        verifyNothingCreated();
        verify(producer, never()).push(eq(UPDATE_TOPIC), any());
    }

    @Test
    @DisplayName("should search activity facilities with the RequestInfo the UI sent")
    void searchesWithCallersRequestInfo() throws Exception {
        linkedFacilities("F1", "F2");
        existingActivityFacilities(Map.of("F1", true));
        FieldPlanRequest request = scheduledSaveOf("SCHEDULED");

        service.updateFieldPlan(request);

        ArgumentCaptor<Object> body = ArgumentCaptor.forClass(Object.class);
        verify(serviceRequestRepository, times(2)).fetchResult(urlContaining(ACTIVITY_FACILITY_SEARCH_URL), body.capture());
        // The project manager's own identity: the search only shows them every facility of the plan
        // because of their role, which a substituted system identity does not carry.
        for (Object sent : body.getAllValues()) {
            assertSame(request.getRequestInfo(), ((Map<?, ?>) sent).get("RequestInfo"));
        }
    }

    @Test
    @DisplayName("should page the activity search to totalCount, not stop on a short page")
    void pagesActivitySearchUntilTotalCount() throws Exception {
        linkedFacilities("F1", "F2");
        // The activity service can cap a page below the limit asked for: a 1-row page out of 2 is
        // not the end, and stopping there would send F2 to be created again.
        searchAnswers(false, activityPage(2, "F1"), activityPage(2, "F2"));
        searchAnswers(true, activityPage(2, "F1"), activityPage(2, "F2"));

        service.updateFieldPlan(scheduledSaveOf("SCHEDULED"));

        verifyNothingCreated();
    }

    @Test
    @DisplayName("should create one set for a facility linked twice")
    void dedupesFacilityLinkedTwice() throws Exception {
        linkedFacilities("F3", "F3");
        existingActivityFacilities(Map.of());

        service.updateFieldPlan(scheduledSaveOf("SCHEDULED"));

        assertEquals(List.of("F3"), createdActivityFacilities().stream()
                .map(ActivityFacility::getFacilityId).collect(Collectors.toList()));
    }
}
