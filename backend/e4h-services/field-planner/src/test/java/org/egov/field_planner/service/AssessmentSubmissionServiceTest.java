package org.egov.field_planner.service;

import org.egov.common.contract.request.RequestInfo;
import org.egov.field_planner.repository.AssessmentFacilityRepository;
import org.egov.field_planner.repository.AssessmentSubmissionRepository;
import org.egov.field_planner.util.AssessmentConstants;
import org.egov.field_planner.web.models.AssessmentFormField;
import org.egov.field_planner.web.models.AssessmentFormSchema;
import org.egov.field_planner.web.models.PlanFacility;
import org.egov.field_planner.web.models.SubmissionFormResolveRequest;
import org.egov.field_planner.web.models.SubmissionFormResolveResponse;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * The submission queue hands the app a facility category's display name, while the plan facility
 * snapshot holds its MDMS code. Resolving the form must compare the two as codes.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AssessmentSubmissionServiceTest {

    private static final String PLAN_FACILITY_ID = "pf-1";

    /** facility.FacilityCategory as MDMS has it: code -> display name. */
    private static final Map<String, String> CATEGORIES = Map.of(
            "HEALTH", "Health",
            "ANGANWADI", "Anganwadi",
            "RAITHA_SAMPARKA_KENDRA", "Raitha Samparka Kendra");

    @Mock
    private AssessmentFacilityRepository facilityRepository;
    @Mock
    private AssessmentSubmissionRepository submissionRepository;
    @Mock
    private AssessmentMdmsService mdmsService;
    @Mock
    private AssessmentFacilityMdmsService facilityMdmsService;

    @InjectMocks
    private AssessmentSubmissionService service;

    private final RequestInfo requestInfo = RequestInfo.builder().build();

    @BeforeEach
    void setUp() {
        // Same rule as AssessmentFacilityMdmsService.resolveCode: a code or a name gives the code.
        when(facilityMdmsService.resolveCategoryCode(any(), anyString(), any())).thenAnswer(inv -> {
            String value = inv.getArgument(2);
            if (value == null || value.isBlank()) {
                return null;
            }
            String trimmed = value.trim();
            return CATEGORIES.entrySet().stream()
                    .filter(e -> e.getKey().equalsIgnoreCase(trimmed) || e.getValue().equalsIgnoreCase(trimmed))
                    .map(Map.Entry::getKey)
                    .findFirst()
                    .orElse(trimmed.toUpperCase());
        });
        when(mdmsService.resolveFormType(any(PlanFacility.class), any(), any())).thenReturn("AWC_FIELD");
        when(mdmsService.getFormSchema(any(), anyString(), anyString())).thenReturn(AssessmentFormSchema.builder()
                .formType("AWC_FIELD")
                .fields(List.of(new AssessmentFormField()))
                .build());
    }

    private void givenSnapshotCategory(String category) {
        when(facilityRepository.findById(PLAN_FACILITY_ID)).thenReturn(Optional.of(PlanFacility.builder()
                .planFacilityId(PLAN_FACILITY_ID)
                .facilityCategory(category)
                .build()));
    }

    private SubmissionFormResolveRequest resolveRequest(String category) {
        return SubmissionFormResolveRequest.builder()
                .requestInfo(requestInfo)
                .planFacilityId(PLAN_FACILITY_ID)
                .facilityCategory(category)
                .assessmentPhase(AssessmentConstants.PHASE_FIELD)
                .tenantId("in")
                .build();
    }

    @Test
    @DisplayName("should resolve the form when an RSK facility is sent by its display name")
    void resolveFormAcceptsMultiWordDisplayName() {
        givenSnapshotCategory("RAITHA_SAMPARKA_KENDRA");

        SubmissionFormResolveResponse response = service.resolveForm(resolveRequest("Raitha Samparka Kendra"));

        assertEquals("AWC_FIELD", response.getFormType());
        verify(mdmsService).resolveFormType(any(PlanFacility.class), eq("RAITHA_SAMPARKA_KENDRA"),
                eq(AssessmentConstants.PHASE_FIELD));
    }

    @Test
    @DisplayName("should pass the category code, not the display name, when choosing the form")
    void resolveFormPassesCodeForHealth() {
        givenSnapshotCategory("HEALTH");

        service.resolveForm(resolveRequest("Health"));

        verify(mdmsService).resolveFormType(any(PlanFacility.class), eq("HEALTH"),
                eq(AssessmentConstants.PHASE_FIELD));
    }

    @Test
    @DisplayName("should still accept the category sent as its code")
    void resolveFormAcceptsCode() {
        givenSnapshotCategory("RAITHA_SAMPARKA_KENDRA");

        SubmissionFormResolveResponse response = service.resolveForm(resolveRequest("RAITHA_SAMPARKA_KENDRA"));

        assertEquals("AWC_FIELD", response.getFormType());
    }

    @Test
    @DisplayName("should reject a category that differs from the plan facility snapshot")
    void resolveFormRejectsRealMismatch() {
        givenSnapshotCategory("RAITHA_SAMPARKA_KENDRA");

        CustomException ex = assertThrows(CustomException.class,
                () -> service.resolveForm(resolveRequest("Health")));

        assertEquals(AssessmentConstants.ASSESSMENT_CATEGORY_MISMATCH, ex.getCode());
        verify(mdmsService, never()).getFormSchema(any(), anyString(), anyString());
    }

    @Test
    @DisplayName("should reject a request with no category when the snapshot has one")
    void resolveFormRejectsMissingCategory() {
        givenSnapshotCategory("ANGANWADI");

        CustomException ex = assertThrows(CustomException.class,
                () -> service.resolveForm(resolveRequest(null)));

        assertEquals(AssessmentConstants.ASSESSMENT_CATEGORY_MISMATCH, ex.getCode());
    }

    @Test
    @DisplayName("should skip the check when the snapshot has no category")
    void resolveFormSkipsCheckWithoutSnapshot() {
        givenSnapshotCategory(null);

        SubmissionFormResolveResponse response = service.resolveForm(resolveRequest("Anganwadi"));

        assertEquals("AWC_FIELD", response.getFormType());
        verify(mdmsService).resolveFormType(any(PlanFacility.class), eq("ANGANWADI"),
                eq(AssessmentConstants.PHASE_FIELD));
    }
}
