package facility.service;

import facility.web.models.Facility;
import facility.web.models.BoundaryRelationshipRequest;
import org.egov.common.contract.request.RequestInfo;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** The facility's boundary node follows its active status, so inactive facilities leave the pickers (#3365). */
@ExtendWith(MockitoExtension.class)
class FacilityActiveBoundaryTest {

    private static final String BLOCK = "India_Karnataka_Dharwad_Hubli";
    private static final String CODE = BLOCK + "_F1";
    private static final RequestInfo REQUEST_INFO = new RequestInfo();

    @Mock private BoundaryService boundaryService;
    @Mock private BoundaryValidator boundaryValidator;

    @InjectMocks private FacilityService facilityService;

    private static Facility stored(Boolean isActive) {
        return Facility.builder().facilityId("F1").tenantId("in").boundaryCode(CODE).isActive(isActive).build();
    }

    @Test
    void deactivatingRemovesTheFacilityRelationship() {
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(true), false, "in", REQUEST_INFO);

        ArgumentCaptor<BoundaryRelationshipRequest> captor = ArgumentCaptor.forClass(BoundaryRelationshipRequest.class);
        verify(boundaryService).deleteBoundaryRelationship(captor.capture());
        assertEquals(CODE, captor.getValue().getBoundaryRelationship().getCode());
        assertEquals("Facility", captor.getValue().getBoundaryRelationship().getBoundaryType());
        assertEquals("SELCO", captor.getValue().getBoundaryRelationship().getHierarchyType());
        assertEquals("in", captor.getValue().getBoundaryRelationship().getTenantId());
    }

    @Test
    void reactivatingRecreatesTheRelationshipUnderTheBlock() {
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(false), true, "in", REQUEST_INFO);

        ArgumentCaptor<BoundaryRelationshipRequest> captor = ArgumentCaptor.forClass(BoundaryRelationshipRequest.class);
        verify(boundaryService).createBoundaryRelationship(captor.capture());
        assertEquals(CODE, captor.getValue().getBoundaryRelationship().getCode());
        assertEquals(BLOCK, captor.getValue().getBoundaryRelationship().getParent());
    }

    @Test
    void noStatusChangeTouchesNothing() {
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(true), true, "in", REQUEST_INFO);
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(true), null, "in", REQUEST_INFO);
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(null), null, "in", REQUEST_INFO);
        facilityService.syncFacilityBoundaryWithActiveStatus(stored(false), false, "in", REQUEST_INFO);

        verifyNoInteractions(boundaryService, boundaryValidator);
    }

    @Test
    void aFailedDeleteFailsTheUpdate() {
        when(boundaryService.deleteBoundaryRelationship(any())).thenThrow(new RuntimeException("boundary-service down"));

        assertThrows(RuntimeException.class,
                () -> facilityService.syncFacilityBoundaryWithActiveStatus(stored(true), false, "in", REQUEST_INFO));
    }
}
