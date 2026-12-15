package org.egov.rms.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.egov.rms.model.Alert;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Instant;

/**
 * Enforces facility-level policies that suppress new IM tickets: the MDMS district allowlist and
 * RMS ticket pauses. Open-ticket duplication is decided separately by {@link OpenIncidentChecker}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TicketCreationGuardService {

    private final TicketPauseService ticketPauseService;
    private final FacilityEligibilityService facilityEligibilityService;
    private final FacilityServiceClient facilityServiceClient;

    /**
     * @return true when this alert must not result in a new ticket (facility not eligible or paused).
     */
    public boolean shouldBlockTicketCreation(Alert alert) {
        if (alert == null || !StringUtils.hasText(alert.getFacilityId())) {
            return false;
        }
        String facilityId = alert.getFacilityId();
        String hfrId = alert.getHfrId();

        if (!facilityEligibilityService.isEligibleByHfrOrFacilityId(hfrId, facilityId)) {
            log.info(
                    "TICKET POLICY: Skipping ticket — facility not eligible under MDMS district allowlist (facilityId={}, hfrId={}, alert type {}, subType {})",
                    facilityId, hfrId, alert.getAlertType(), alert.getAlertSubType());
            return true;
        }

        if (isPausedUnderAnyKnownId(alert, Instant.now())) {
            log.info(
                    "TICKET POLICY: Skipping ticket — facility {} is currently paused for RMS auto ticket creation (alert type {}, subType {})",
                    facilityId, alert.getAlertType(), alert.getAlertSubType());
            return true;
        }

        return false;
    }

    /**
     * Alerts carry the RMS center id in {@code facilityId}, while pause records are keyed on the
     * registry facility id captured by the pause screen. Matching on the alert id alone therefore
     * never hits a pause created from the UI, so resolve the registry id from the alert's
     * identifier and check that too.
     */
    private boolean isPausedUnderAnyKnownId(Alert alert, Instant now) {
        String facilityId = alert.getFacilityId();
        if (ticketPauseService.isFacilityPaused(facilityId, now)) {
            return true;
        }

        String registryFacilityId = facilityServiceClient.resolveRegistryFacilityId(alert);
        if (registryFacilityId == null || registryFacilityId.equals(facilityId)) {
            return false;
        }
        return ticketPauseService.isFacilityPaused(registryFacilityId, now);
    }
}
