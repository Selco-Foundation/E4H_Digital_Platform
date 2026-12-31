package org.egov.im.validator;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import static org.egov.im.util.IMConstants.IM_WF_REOPEN;
import static org.egov.im.util.IMConstants.REJECTED;
import static org.egov.im.util.IMConstants.RMS_DEVICE_REJECTED;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** The 10-day idle limit on REOPEN is for complainants; the CRM reopens a declined RMS Device ticket at any time. */
class ReopenValidationTest {

    private static final long TEN_DAYS = 10L * 24 * 3600 * 1000;

    private final ServiceRequestValidator validator;

    ReopenValidationTest() {
        IMConfiguration config = new IMConfiguration();
        config.setComplainMaxIdleTime(TEN_DAYS);
        validator = new ServiceRequestValidator(config, null, null, null, null, null, null, null);
    }

    @Test
    void crmReopensADeclinedRmsDeviceTicketAfterTheIdleLimit() {
        assertDoesNotThrow(() -> validator.validateReOpen(reopen(RMS_DEVICE_REJECTED, 30)));
    }

    @Test
    void aRejectedTicketStillHonoursTheIdleLimit() {
        assertThrows(CustomException.class, () -> validator.validateReOpen(reopen(REJECTED, 30)));
        assertDoesNotThrow(() -> validator.validateReOpen(reopen(REJECTED, 1)));
    }

    private static IncidentRequest reopen(String status, int daysIdle) {
        User user = new User();
        user.setType("EMPLOYEE");
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(user).build())
                .incident(Incident.builder()
                        .applicationStatus(status)
                        .auditDetails(AuditDetails.builder()
                                .lastModifiedTime(System.currentTimeMillis() - daysIdle * 24L * 3600 * 1000).build())
                        .build())
                .workflow(Workflow.builder().action(IM_WF_REOPEN).build())
                .build();
    }
}
