package org.egov.activity.validator;

import org.egov.activity.web.models.ActivityFacilitySearchCriteria;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

/** /_search validation of assignedFrom / assignedTo. */
class ActivitySearchAssignmentWindowTest {

    private final ActivityValidator validator = new ActivityValidator(null, null, null);

    private void validate(Long from, Long to) {
        User user = new User();
        user.setUuid("caller-uuid");
        RequestInfo requestInfo = new RequestInfo();
        requestInfo.setUserInfo(user);
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .tenantId("in").assignedFrom(from).assignedTo(to).build();
        validator.validateSearchActivityRequest(ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo).criteria(criteria).build(), 10, 0, "in");
    }

    @Test
    @DisplayName("either bound is enough as the only search field")
    void windowAloneIsAValidSearch() {
        assertDoesNotThrow(() -> validate(1_000L, null));
        assertDoesNotThrow(() -> validate(null, 2_000L));
        assertDoesNotThrow(() -> validate(1_000L, 1_000L));
    }

    @Test
    @DisplayName("no search field at all is still refused")
    void noFieldIsRefused() {
        assertEquals("ACTIVITY_SEARCH_FIELDS",
                assertThrows(CustomException.class, () -> validate(null, null)).getCode());
    }

    @Test
    @DisplayName("a reversed window is refused")
    void reversedWindowIsRefused() {
        assertEquals("INVALID_DATE_RANGE",
                assertThrows(CustomException.class, () -> validate(2_000L, 1_000L)).getCode());
    }
}
