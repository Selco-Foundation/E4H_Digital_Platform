package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityAssignmentRepository;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.enrichment.ActivityEnrichment;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** /_search's projectIds filter, turned into installation plans before the query. */
class ActivityProjectFilterTest {

    private static final RequestInfo REQUEST_INFO = new RequestInfo();

    private ActivityValidator activityValidator;
    private ActivityService service;

    @BeforeEach
    void setUp() {
        activityValidator = mock(ActivityValidator.class);
        ActivityConfiguration config = new ActivityConfiguration();
        config.setTenantId("in");
        service = new ActivityService(mock(ActivityFacilityRepository.class), mock(ActivityEnrichment.class), config,
                activityValidator, mock(Producer.class), mock(FacilityWorkflowService.class), mock(ActivityServiceUtil.class),
                mock(ServiceRequestRepository.class), mock(JdbcTemplate.class), mock(ActivityFacilityUsersService.class),
                new ObjectMapper(), mock(ActivityAssignmentRepository.class), mock(BoundaryUtil.class),
                mock(AmcSchedulerService.class), mock(ActivityAnalyticsService.class), mock(BomPdfService.class),
                mock(ActivityFacilityUserFanoutService.class), mock(ReviewerActionGuard.class),
                mock(ReportVersionService.class));
    }

    private static ActivityFacilitySearchRequest request(ActivityFacilitySearchCriteria criteria) {
        return ActivityFacilitySearchRequest.builder().requestInfo(REQUEST_INFO).criteria(criteria).build();
    }

    @Test
    @DisplayName("no projectIds: nothing changes, field-planner is not called")
    void noProjects() {
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder().tenantId("in").build();
        service.applyProjectFilter(request(criteria), "in");

        assertNull(criteria.getFieldPlanId());
        assertFalse(criteria.isNoProjectMatch());
        verifyNoInteractions(activityValidator);
    }

    @Test
    @DisplayName("projects become their installation plans")
    void projectsToPlans() {
        when(activityValidator.getFieldPlanIdsByProjectIds(REQUEST_INFO, List.of("p1", "p2"), "in"))
                .thenReturn(List.of("fp1", "fp2"));
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").projectIds(List.of("p1", " ", "p2", "p1")).build();

        service.applyProjectFilter(request(criteria), null);

        assertEquals(List.of("fp1", "fp2"), criteria.getFieldPlanId());
        assertFalse(criteria.isNoProjectMatch());
    }

    @Test
    @DisplayName("intersected with a fieldPlanId already in the request")
    void intersectsWithFieldPlanIds() {
        when(activityValidator.getFieldPlanIdsByProjectIds(any(), any(), any())).thenReturn(List.of("fp1", "fp2"));
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").projectIds(List.of("p1")).fieldPlanId(List.of("fp2", "fp9")).build();

        service.applyProjectFilter(request(criteria), "in");

        assertEquals(List.of("fp2"), criteria.getFieldPlanId());
    }

    @Test
    @DisplayName("projects without plans match nothing")
    void noPlans() {
        when(activityValidator.getFieldPlanIdsByProjectIds(any(), any(), any())).thenReturn(List.of());
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").projectIds(List.of("p1")).build();

        service.applyProjectFilter(request(criteria), "in");

        assertTrue(criteria.isNoProjectMatch());
    }
}
