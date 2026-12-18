package org.selco.e4h.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** The forward path whose SLAs are counted ahead of time, before SEM 4.0 and for the new rounds. */
class PrioritySLAServiceFollowUpTest {

    private static final List<String> OOW_TAIL = List.of("PENDING_ASSIGNMENT_OUT_OF_WARRANTY", "PENDING_RESOLUTION_OUT_OF_WARRANTY");

    @Test
    void statesBeforeSem40AreUnchanged() {
        assertEquals(List.of("PENDINGRESOLUTION"), PrioritySLAService.followUpSlaStates("PENDINGFORASSIGNMENT"));
        assertEquals(List.of("RMS_DEVICE_PENDING_TECH_POC", "RMS_DEVICE_PENDINGRESOLUTION"),
                PrioritySLAService.followUpSlaStates("PENDINGFORASSIGNMENT_RMS_DEVICE"));
        assertEquals(List.of("PENDING_RESOLUTION_OUT_OF_SCOPE"), PrioritySLAService.followUpSlaStates("OUT_OF_SCOPE"));
        assertEquals(OOW_TAIL, PrioritySLAService.followUpSlaStates("OUT_OF_WARRANTY_PENDING_TECH_POC"));
        assertEquals(List.of("OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2", "PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
                "PENDING_RESOLUTION_OUT_OF_WARRANTY"), PrioritySLAService.followUpSlaStates("PENDING_REVISION"));
        assertEquals(List.of("PENDING_RESOLUTION_OUT_OF_WARRANTY"),
                PrioritySLAService.followUpSlaStates("PENDING_ASSIGNMENT_OUT_OF_WARRANTY"));
        assertEquals(List.of(), PrioritySLAService.followUpSlaStates("PENDINGRESOLUTION"));
    }

    @Test
    void newRoundsFollowTheSamePath() {
        assertEquals(OOW_TAIL, PrioritySLAService.followUpSlaStates("OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4"));
        assertEquals(List.of("OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3", "PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
                "PENDING_RESOLUTION_OUT_OF_WARRANTY"), PrioritySLAService.followUpSlaStates("PENDING_REVISION_ROUND_2"));
        assertEquals(List.of("PENDING_SPOC_QUOTATION_REVIEW_ROUND_2", "PENDING_RESOLUTION_OUT_OF_WARRANTY"),
                PrioritySLAService.followUpSlaStates("PENDING_UPDATED_QUOTATION_ROUND_2"));
        assertEquals(List.of("PENDING_RESOLUTION_OUT_OF_WARRANTY"),
                PrioritySLAService.followUpSlaStates("PENDING_SPOC_QUOTATION_REVIEW_ROUND_3"));
        assertEquals(List.of(), PrioritySLAService.followUpSlaStates("PENDING_RESOLUTION_SENT_BACK"));
        assertEquals(List.of(), PrioritySLAService.followUpSlaStates("RMS_DEVICE_REJECTED"));
    }
}
