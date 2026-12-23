package org.egov.activity.web.models.otp;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Message consumed by egov-notification-sms. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class SmsRequest {
    private String mobileNumber;
    private String message;
}
