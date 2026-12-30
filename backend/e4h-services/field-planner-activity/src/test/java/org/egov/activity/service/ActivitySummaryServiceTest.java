package org.egov.activity.service;

import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.summary.ActivitySummaryResponse;
import org.egov.activity.web.models.summary.StatusPlanCount;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ActivitySummaryServiceTest {

    private ActivityFacilityRepository repository;
    private ActivityValidator validator;
    private ActivitySummaryService service;

    @BeforeEach
    void setUp() {
        repository = mock(ActivityFacilityRepository.class);
        validator = mock(ActivityValidator.class);
        service = new ActivitySummaryService(repository, validator);
    }

    private static RequestInfo caller(String... roleCodes) {
        User user = new User();
        user.setUuid("caller-uuid");
        user.setRoles(Arrays.stream(roleCodes).map(c -> Role.builder().code(c).build()).collect(Collectors.toList()));
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return requestInfo;
    }

    private static ActivityFacilitySearchRequest request(RequestInfo requestInfo, ActivityFacilitySearchCriteria criteria) {
        return ActivityFacilitySearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
    }

    private static final List<StatusPlanCount> ROWS = List.of(
            new StatusPlanCount("ASSIGNED_TO_FIELD_STAFF", "fp-1", 4),
            new StatusPlanCount("ASSIGNED_TO_FIELD_STAFF", "fp-2", 1),
            new StatusPlanCount("ASSIGNED_TO_FIELD_SUPERVISOR", "fp-1", 2),
            new StatusPlanCount("SUBMITTED_BY_FIELD_STAFF", "fp-1", 3),
            new StatusPlanCount("REJECTED_BY_FIELD_SUPERVISOR", "fp-2", 1),
            new StatusPlanCount("REJECTED_BY_QC_SPOC", "fp-2", 2),
            new StatusPlanCount("APPROVED_BY_SUPERVISOR", "fp-1", 1),
            new StatusPlanCount("SUBMITTED_BY_SUPERVISOR", "fp-3", 5),
            new StatusPlanCount("PENDING_APPROVAL_FLAGGED_FOR_QC", "fp-3", 1),
            new StatusPlanCount("APPROVED_BY_QC_SPOC", "fp-3", 7),
            new StatusPlanCount(null, "fp-3", 1));

    @Test
    @DisplayName("statuses fold into the technician groups; unknown/null statuses count only in total")
    void technicianGroups() {
        ActivitySummaryResponse response = ActivitySummaryService.summarize(ROWS, false);

        assertEquals(28, response.getTotal());
        assertEquals(7, response.getInstallation().getDue());           // 5 staff + 2 supervisor
        assertEquals(5, response.getInstallation().getAssigned());      // 4 + 1, summed across plans
        assertEquals(3, response.getInstallation().getPendingApproval());
        assertEquals(3, response.getInstallation().getRejected());      // 1 + 2
        assertEquals(14, response.getInstallation().getApproved());     // 1 + 5 + 1 + 7
        assertEquals(5L, response.getStatusCounts().get("ASSIGNED_TO_FIELD_STAFF"));
        assertEquals(9, response.getStatusCounts().size()); // the null-status row is not keyed
        assertNull(response.getSupervisor());
    }

    @Test
    @DisplayName("a supervisor also gets the supervisor groups")
    void supervisorGroups() {
        ActivitySummaryResponse response = ActivitySummaryService.summarize(ROWS, true);

        assertNotNull(response.getSupervisor());
        assertEquals(3, response.getSupervisor().getForReview());
        assertEquals(2, response.getSupervisor().getAssignedToMe());
        assertEquals(5, response.getSupervisor().getSubmitted());
        assertEquals(2, response.getSupervisor().getRejectedByQc());
        assertEquals(7, response.getSupervisor().getApprovedByQc());
    }

    @Test
    @DisplayName("supervisor means the INSTALLATION_REPORT_PART_B_EDITOR role")
    void supervisorRole() {
        assertTrue(ActivitySummaryService.isSupervisor(caller("INSTALLATION_REPORT_PART_B_EDITOR")));
        assertFalse(ActivitySummaryService.isSupervisor(caller("INSTALLATION_REPORT_PART_A_EDITOR")));
        assertFalse(ActivitySummaryService.isSupervisor(new RequestInfo()));
    }

    @Test
    @DisplayName("projectCount resolves the distinct plans once; a statuses filter is dropped")
    @SuppressWarnings("unchecked")
    void projectCountAndStatusesDropped() {
        when(repository.getActivityFacilityStatusSummary(any())).thenReturn(ROWS);
        when(validator.getProjectIdsByFieldPlanIds(any(), anyCollection(), eq("in"))).thenReturn(Set.of("p-1", "p-2"));
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").statuses(List.of("APPROVED_BY_QC_SPOC")).build();

        ActivitySummaryResponse response = service.summarize(request(caller("INSTALLATION_REPORT_PART_A_EDITOR"), criteria), "in");

        assertEquals(2, response.getProjectCount());
        ArgumentCaptor<java.util.Collection<String>> plans = ArgumentCaptor.forClass(java.util.Collection.class);
        verify(validator).getProjectIdsByFieldPlanIds(any(), plans.capture(), eq("in"));
        assertEquals(Set.of("fp-1", "fp-2", "fp-3"), Set.copyOf(plans.getValue()));
        ArgumentCaptor<ActivityFacilitySearchRequest> searched = ArgumentCaptor.forClass(ActivityFacilitySearchRequest.class);
        verify(repository).getActivityFacilityStatusSummary(searched.capture());
        assertNull(searched.getValue().getCriteria().getStatuses());
    }

    @Test
    @DisplayName("field-planner down: the counts still come back, projectCount is left empty")
    void projectCountDegrades() {
        when(repository.getActivityFacilityStatusSummary(any())).thenReturn(ROWS);
        when(validator.getProjectIdsByFieldPlanIds(any(), anyCollection(), any())).thenThrow(new RuntimeException("down"));

        ActivitySummaryResponse response = service.summarize(
                request(caller(), ActivityFacilitySearchCriteria.builder().tenantId("in").build()), null);

        assertNull(response.getProjectCount());
        assertEquals(28, response.getTotal());
    }

    @Test
    @DisplayName("nothing in scope: zero projects, no field-planner call")
    void emptyScope() {
        when(repository.getActivityFacilityStatusSummary(any())).thenReturn(List.of());

        ActivitySummaryResponse response = service.summarize(
                request(caller(), ActivityFacilitySearchCriteria.builder().tenantId("in").build()), "in");

        assertEquals(0, response.getProjectCount());
        assertEquals(0, response.getTotal());
        verifyNoInteractions(validator);
    }

    @Test
    @DisplayName("a caller without uuid, or a tenant mismatch, is refused")
    void validation() {
        RequestInfo noUuid = caller();
        noUuid.getUserInfo().setUuid(null);
        assertThrows(CustomException.class, () -> service.summarize(
                request(noUuid, ActivityFacilitySearchCriteria.builder().tenantId("in").build()), "in"));
        assertThrows(CustomException.class, () -> service.summarize(
                request(caller(), ActivityFacilitySearchCriteria.builder().tenantId("in").build()), "in.other"));
        assertThrows(CustomException.class, () -> service.summarize(request(caller(), null), null));
        verifyNoInteractions(repository);
    }
}
