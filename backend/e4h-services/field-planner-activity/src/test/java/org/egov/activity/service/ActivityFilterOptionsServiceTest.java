package org.egov.activity.service;

import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.Boundary;
import org.egov.activity.web.models.filter.BoundaryOption;
import org.egov.activity.web.models.filter.FilterOptionRow;
import org.egov.activity.web.models.filter.FilterOptionsResponse;
import org.egov.activity.web.models.filter.ProjectOption;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ActivityFilterOptionsServiceTest {

    private static final String TUMKUR = "India_Karnataka_Tumkur";
    private static final String KUNIGAL = "India_Karnataka_Tumkur_Kunigal";
    private static final String TIPTUR = "India_Karnataka_Tumkur_Tiptur";
    private static final String MYSORE = "India_Karnataka_Mysore";
    private static final String HUNSUR = "India_Karnataka_Mysore_Hunsur";

    private static final Map<String, Boundary> BLOCKS = Map.of(
            KUNIGAL, Boundary.builder().state("India_Karnataka").district(TUMKUR).build(),
            TIPTUR, Boundary.builder().state("India_Karnataka").district(TUMKUR).build(),
            HUNSUR, Boundary.builder().state("India_Karnataka").district(MYSORE).build());

    private ActivityFacilityRepository repository;
    private ActivityValidator validator;
    private ActivityService activityService;
    private BoundaryUtil boundaryUtil;
    private BoundaryLocalizationUtil localizationUtil;
    private ActivityFilterOptionsService service;

    @BeforeEach
    void setUp() {
        repository = mock(ActivityFacilityRepository.class);
        validator = mock(ActivityValidator.class);
        activityService = mock(ActivityService.class);
        boundaryUtil = mock(BoundaryUtil.class);
        localizationUtil = mock(BoundaryLocalizationUtil.class);
        service = new ActivityFilterOptionsService(repository, validator, activityService, boundaryUtil, localizationUtil);
        when(boundaryUtil.getBoundaryByCode()).thenReturn(BLOCKS);
    }

    private static ActivityFacilitySearchRequest request(ActivityFacilitySearchCriteria criteria) {
        User user = new User();
        user.setUuid("caller-uuid");
        user.setRoles(new ArrayList<>());
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        return ActivityFacilitySearchRequest.builder().requestInfo(requestInfo).criteria(criteria).build();
    }

    private static ActivityFacilitySearchCriteria tenantOnly() {
        return ActivityFacilitySearchCriteria.builder().tenantId("in").build();
    }

    @Test
    @DisplayName("builds every category from the caller's rows, localized and sorted by name")
    void buildsAllCategories() {
        when(repository.getActivityFacilityFilterOptions(any())).thenReturn(List.of(
                new FilterOptionRow("fp-1", KUNIGAL + "_FAC/2026/16548", "SOLAR_5KW"),
                new FilterOptionRow("fp-1", KUNIGAL + "_FAC/2026/16549", "SOLAR_10KW"),
                new FilterOptionRow("fp-2", TIPTUR + "_FAC/2026/1", null),
                new FilterOptionRow("fp-2", HUNSUR + "_FAC/2026/2", " SOLAR_5KW "),
                new FilterOptionRow(null, null, "")));
        when(validator.getProjectNamesByFieldPlanIds(any(), eq(Set.of("fp-1", "fp-2")), eq("in")))
                .thenReturn(Map.of("p-2", "Zeta", "p-1", "Alpha"));
        when(localizationUtil.localizeBoundaryCodes(any(), any(), eq("kn_IN"))).thenReturn(Map.of(
                TUMKUR, "Tumakuru", MYSORE, "Mysuru", KUNIGAL, "Kunigal", HUNSUR, "Hunasuru"));

        FilterOptionsResponse response = service.getFilterOptions(request(tenantOnly()), null, "kn_IN");

        assertEquals(List.of(new ProjectOption("p-1", "Alpha"), new ProjectOption("p-2", "Zeta")), response.getProjects());
        assertEquals(List.of("SOLAR_10KW", "SOLAR_5KW"), response.getSystemTypes());
        assertEquals(List.of(new BoundaryOption(MYSORE, "Mysuru", null), new BoundaryOption(TUMKUR, "Tumakuru", null)),
                response.getDistricts());
        assertEquals(List.of(
                new BoundaryOption(HUNSUR, "Hunasuru", MYSORE),
                new BoundaryOption(TIPTUR, TIPTUR, TUMKUR),
                new BoundaryOption(KUNIGAL, "Kunigal", TUMKUR)).stream()
                        .sorted(Comparator.comparing(BoundaryOption::getName, String.CASE_INSENSITIVE_ORDER)).toList(),
                response.getBlocks());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> codes = ArgumentCaptor.forClass(Collection.class);
        verify(localizationUtil, times(1)).localizeBoundaryCodes(codes.capture(), any(), eq("kn_IN"));
        assertEquals(Set.of(TUMKUR, MYSORE, KUNIGAL, TIPTUR, HUNSUR), new HashSet<>(codes.getValue()));
    }

    @Test
    @DisplayName("statuses are dropped, the project filter is applied, the query stays scoped to the caller")
    void normalisesTheRequest() {
        when(repository.getActivityFacilityFilterOptions(any())).thenReturn(List.of());
        ActivityFacilitySearchCriteria criteria = tenantOnly();
        criteria.setStatuses(List.of("APPROVED_BY_QC_SPOC"));

        FilterOptionsResponse response = service.getFilterOptions(request(criteria), "in", null);

        ArgumentCaptor<ActivityFacilitySearchRequest> captor = ArgumentCaptor.forClass(ActivityFacilitySearchRequest.class);
        verify(repository).getActivityFacilityFilterOptions(captor.capture());
        assertNull(captor.getValue().getCriteria().getStatuses());
        verify(activityService).applyProjectFilter(captor.getValue(), "in");
        assertTrue(response.getProjects().isEmpty());
        assertTrue(response.getDistricts().isEmpty());
        verifyNoInteractions(validator, localizationUtil);
    }

    @Test
    @DisplayName("field-planner down: no projects, the other categories still answer")
    void fieldPlannerDown() {
        when(repository.getActivityFacilityFilterOptions(any())).thenReturn(List.of(
                new FilterOptionRow("fp-1", KUNIGAL + "_F1", "SOLAR_5KW")));
        when(validator.getProjectNamesByFieldPlanIds(any(), any(), any())).thenThrow(new RuntimeException("timeout"));
        when(localizationUtil.localizeBoundaryCodes(any(), any(), any())).thenReturn(Map.of());

        FilterOptionsResponse response = service.getFilterOptions(request(tenantOnly()), null, null);

        assertTrue(response.getProjects().isEmpty());
        assertEquals(List.of("SOLAR_5KW"), response.getSystemTypes());
        assertEquals(List.of(new BoundaryOption(TUMKUR, TUMKUR, null)), response.getDistricts());
        assertEquals(List.of(new BoundaryOption(KUNIGAL, KUNIGAL, TUMKUR)), response.getBlocks());
        verify(localizationUtil).localizeBoundaryCodes(any(), any(), eq("en_IN"));
    }

    @Test
    @DisplayName("a project without a name falls back to its id")
    void projectNameFallback() {
        Map<String, String> names = new HashMap<>();
        names.put("p-9", null);
        assertEquals(List.of(new ProjectOption("p-9", "p-9")), ActivityFilterOptionsService.projectOptions(names));
    }

    @Test
    @DisplayName("boundary resolution: block leaf, plain block, plain district, unknown code")
    void resolvesBoundaries() {
        ActivityFilterOptionsService.BoundaryCodes resolved = ActivityFilterOptionsService.resolveBoundaries(List.of(
                KUNIGAL + "_FAC/2026/16548",
                TIPTUR,
                MYSORE,
                "India_Goa_Panaji_F1",
                "NOUNDERSCORE"), BLOCKS);

        assertEquals(Map.of(KUNIGAL, TUMKUR, TIPTUR, TUMKUR), resolved.blockDistricts());
        assertEquals(Set.of(TUMKUR, MYSORE), resolved.districts().keySet());
    }

    @Test
    @DisplayName("a facility id with underscores still finds its block")
    void facilityIdWithUnderscores() {
        ActivityFilterOptionsService.BoundaryCodes resolved = ActivityFilterOptionsService.resolveBoundaries(
                List.of(KUNIGAL + "_FAC_2026_16548"), BLOCKS);

        assertEquals(Map.of(KUNIGAL, TUMKUR), resolved.blockDistricts());
    }

    @Test
    @DisplayName("locale: blank means en_IN, a malformed one is refused")
    void locale() {
        assertEquals("en_IN", ActivityFilterOptionsService.validateLocale(null));
        assertEquals("hi_IN", ActivityFilterOptionsService.validateLocale(" hi_IN "));
        CustomException e = assertThrows(CustomException.class, () -> ActivityFilterOptionsService.validateLocale("en&x=1"));
        assertEquals("INVALID_LOCALE", e.getCode());
    }

    @Test
    @DisplayName("missing tenant is refused like /_summary")
    void tenantRequired() {
        ActivityFacilitySearchRequest request = request(ActivityFacilitySearchCriteria.builder().build());
        CustomException e = assertThrows(CustomException.class, () -> service.getFilterOptions(request, null, null));
        assertEquals("TENANT_ID", e.getCode());
    }
}
