package org.egov.im.service;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The state whose SLA is added ahead of time, for the states before SEM 4.0 and the new rounds. */
class SLAServiceFollowUpStateTest {

    @ParameterizedTest
    @CsvSource(nullValues = "-", value = {
            // unchanged
            "PENDINGFORASSIGNMENT, PENDINGRESOLUTION",
            "PENDINGFORASSIGNMENT_THEFT, PENDINGRESOLUTION",
            "PENDINGFORASSIGNMENT_RMS_DEVICE, RMS_DEVICE_PENDING_TECH_POC",
            "RMS_DEVICE_PENDING_TECH_POC, RMS_DEVICE_PENDINGRESOLUTION",
            "OUT_OF_WARRANTY_PENDING_TECH_POC, PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
            "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2, PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
            "OUT_OF_SCOPE, PENDING_RESOLUTION_OUT_OF_SCOPE",
            "PENDING_REVISION, OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2",
            "PENDING_ASSIGNMENT_OUT_OF_WARRANTY, PENDING_RESOLUTION_OUT_OF_WARRANTY",
            "PENDINGRESOLUTION, -",
            // SEM 4.0
            "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4, PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
            "PENDING_REVISION_ROUND_2, OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3",
            "PENDING_REVISION_ROUND_3, OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4",
            "PENDING_UPDATED_QUOTATION, PENDING_SPOC_QUOTATION_REVIEW",
            "PENDING_UPDATED_QUOTATION_ROUND_3, PENDING_SPOC_QUOTATION_REVIEW_ROUND_3",
            "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2, PENDING_RESOLUTION_OUT_OF_WARRANTY",
            "PENDING_RESOLUTION_SENT_BACK, -",
            "RMS_DEVICE_REJECTED, -"
    })
    void followUpState(String current, String expected) {
        assertEquals(expected, SLAService.followUpSlaState(current));
    }

    @ParameterizedTest
    @CsvSource({"PENDING_RESOLUTION_SENT_BACK", "PENDING_REVISION_ROUND_3", "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4",
            "PENDING_UPDATED_QUOTATION_ROUND_2", "PENDING_SPOC_QUOTATION_REVIEW"})
    void newStatesBearSla(String state) {
        assertTrue(new SLAService(null).isSlaBearingState(state));
    }
}
