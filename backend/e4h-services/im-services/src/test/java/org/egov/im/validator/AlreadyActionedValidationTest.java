package org.egov.im.validator;

import org.egov.common.contract.request.RequestInfo;
import org.egov.im.util.HRMSUtil;
import org.egov.im.util.JurisdictionAuthorizer;
import org.egov.im.web.models.ActionConflictException;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.egov.im.util.IMConstants.*;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Q-1 (409 on a stale ticket) and Q-26/Q-42 (no State SPOC / Tech PoC for the ticket's boundary). */
class AlreadyActionedValidationTest {

    private static final String BOUNDARY = "India_Karnataka_Ballari";
    private static final String CHAIN = "India,India_Karnataka,India_Karnataka_Ballari";

    private HRMSUtil hrmsUtil;
    private JurisdictionAuthorizer jurisdictionAuthorizer;
    private ServiceRequestValidator validator;

    @BeforeEach
    void setUp() {
        hrmsUtil = mock(HRMSUtil.class);
        jurisdictionAuthorizer = mock(JurisdictionAuthorizer.class);
        when(jurisdictionAuthorizer.ancestorChainCsv(any(), eq(BOUNDARY), anyString())).thenReturn(CHAIN);
        validator = new ServiceRequestValidator(null, null, hrmsUtil, jurisdictionAuthorizer, null, null, null, null);
    }

    @Test
    void aMatchingStatusAndTimestampPasses() {
        assertDoesNotThrow(() -> validator.validateNotAlreadyActioned(
                request(OOS_SEND_BACK, OUT_OF_SCOPE, 1_000L), stored(OUT_OF_SCOPE, 1_000L)));
    }

    @Test
    void aStatusChangedBySomeoneElseIs409() {
        ActionConflictException e = assertThrows(ActionConflictException.class, () -> validator.validateNotAlreadyActioned(
                request(OOS_SEND_BACK, OUT_OF_SCOPE, 1_000L), stored(PENDING_RESOLUTION_SENT_BACK, 2_000L)));
        assertEquals(TICKET_ALREADY_ACTIONED, e.getCode());
    }

    @Test
    void anUpdateInTheSameStateIs409Too() {
        assertThrows(ActionConflictException.class, () -> validator.validateNotAlreadyActioned(
                request(ASSIGN, PENDINGFORASSIGNMENT, 1_000L), stored(PENDINGFORASSIGNMENT, 2_000L)));
    }

    @Test
    void aRequestWithoutTheLoadedValuesIsNotRefused() {
        assertDoesNotThrow(() -> validator.validateNotAlreadyActioned(
                request(ASSIGN, null, null), stored(PENDINGFORASSIGNMENT, 2_000L)));
    }

    @Test
    void markingOutOfScopeNeedsAStateSpoc() {
        when(hrmsUtil.hasActiveRoleHolder(any(), anyString(), eq(ROLE_COMPLAINT_FACILITATOR_1), eq(CHAIN))).thenReturn(false);

        CustomException e = assertThrows(CustomException.class, () -> validator.validateResponsibleRoleExists(
                request(MARK_OUT_OF_SCOPE_ACTION, PENDINGATVENDOR, 1L), stored(PENDINGATVENDOR, 1L)));
        assertEquals(STATE_SPOC_NOT_MAPPED, e.getCode());
    }

    @Test
    void markingOutOfScopePassesWithAStateSpoc() {
        when(hrmsUtil.hasActiveRoleHolder(any(), anyString(), eq(ROLE_COMPLAINT_FACILITATOR_1), eq(CHAIN))).thenReturn(true);

        assertDoesNotThrow(() -> validator.validateResponsibleRoleExists(
                request(MARK_OUT_OF_SCOPE_ACTION, PENDINGATVENDOR, 1L), stored(PENDINGATVENDOR, 1L)));
    }

    @Test
    void assigningAnRmsDeviceTicketNeedsATechPoc() {
        when(hrmsUtil.hasActiveRoleHolder(any(), anyString(), eq(ROLE_COMPLAINT_FACILITATOR_2), eq(CHAIN))).thenReturn(false);

        CustomException e = assertThrows(CustomException.class, () -> validator.validateResponsibleRoleExists(
                request(ASSIGN, PENDINGFORASSIGNMENT_RMS_DEVICE, 1L), stored(PENDINGFORASSIGNMENT_RMS_DEVICE, 1L)));
        assertEquals(TECH_POC_NOT_MAPPED, e.getCode());
    }

    @Test
    void anHrmsOutageRefusesInsteadOfLettingItThrough() {
        when(hrmsUtil.hasActiveRoleHolder(any(), anyString(), anyString(), anyString()))
                .thenThrow(new CustomException(ROLE_HOLDER_CHECK_UNAVAILABLE, "down"));

        CustomException e = assertThrows(CustomException.class, () -> validator.validateResponsibleRoleExists(
                request(ASSIGN, PENDINGFORASSIGNMENT_RMS_DEVICE, 1L), stored(PENDINGFORASSIGNMENT_RMS_DEVICE, 1L)));
        assertEquals(ROLE_HOLDER_CHECK_UNAVAILABLE, e.getCode());
    }

    @Test
    void otherActionsNeedNoRoleHolderLookup() {
        assertDoesNotThrow(() -> validator.validateResponsibleRoleExists(
                request(ASSIGN, PENDINGFORASSIGNMENT, 1L), stored(PENDINGFORASSIGNMENT, 1L)));
        verify(hrmsUtil, never()).hasActiveRoleHolder(any(), any(), any(), any());
    }

    private static IncidentRequest request(String action, String status, Long lastModified) {
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().build())
                .incident(Incident.builder()
                        .incidentId("IM-1")
                        .tenantId("in")
                        .applicationStatus(status)
                        .auditDetails(lastModified == null ? null : AuditDetails.builder().lastModifiedTime(lastModified).build())
                        .build())
                .workflow(Workflow.builder().action(action).build())
                .build();
    }

    private static Incident stored(String status, long lastModified) {
        return Incident.builder()
                .applicationStatus(status)
                .boundaryCode(BOUNDARY)
                .auditDetails(AuditDetails.builder().lastModifiedTime(lastModified).build())
                .build();
    }
}
