package org.egov.rms.service;

import org.egov.rms.model.Alert;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("TicketCreationGuardService Unit Tests")
class TicketCreationGuardServiceTest {

    @Mock
    private TicketPauseService ticketPauseService;

    @Mock
    private FacilityEligibilityService facilityEligibilityService;

    @Mock
    private FacilityServiceClient facilityServiceClient;

    @InjectMocks
    private TicketCreationGuardService guard;

    private Alert alert;

    @BeforeEach
    void setUp() {
        alert = Alert.builder().id("a1").facilityId("CENTER-1").hfrId("HFR-1")
                .alertType(Alert.AlertType.PANEL).alertSubType(Alert.AlertSubType.LOW_GENERATION).build();
        lenient().when(facilityEligibilityService.isEligibleByHfrOrFacilityId(any(), any())).thenReturn(true);
        lenient().when(ticketPauseService.isFacilityPaused(any(), any())).thenReturn(false);
    }

    @Test
    @DisplayName("Facility outside the MDMS district allowlist is blocked")
    void ineligibleFacility_blocks() {
        when(facilityEligibilityService.isEligibleByHfrOrFacilityId("HFR-1", "CENTER-1")).thenReturn(false);

        assertTrue(guard.shouldBlockTicketCreation(alert));
    }

    @Test
    @DisplayName("Pause recorded against the registry facility id blocks the alert")
    void pausedUnderRegistryId_blocks() {
        when(facilityServiceClient.resolveRegistryFacilityId(alert)).thenReturn("FAC-1");
        when(ticketPauseService.isFacilityPaused(eq("FAC-1"), any())).thenReturn(true);

        assertTrue(guard.shouldBlockTicketCreation(alert));
    }

    @Test
    @DisplayName("Eligible, unpaused facility is allowed")
    void eligibleAndUnpaused_allows() {
        when(facilityServiceClient.resolveRegistryFacilityId(alert)).thenReturn("FAC-1");

        assertFalse(guard.shouldBlockTicketCreation(alert));
    }
}
