package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

/**
 * {@code errorCode} is set when {@code valid=false}: OTP_INVALID, OTP_EXPIRED or OTP_TOO_MANY_ATTEMPTS.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class OtpValidateResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("valid")
    private boolean valid;

    @JsonProperty("errorCode")
    private String errorCode;

    @JsonProperty("remainingAttempts")
    private Integer remainingAttempts;
}
