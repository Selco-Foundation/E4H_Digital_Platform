package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

/**
 * {@code sent=false} only when the request was rate-limited: {@code errorCode} says why and
 * {@code resendAfterSeconds} how long to wait before the next try.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class OtpGenerateResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("sent")
    private boolean sent;

    @JsonProperty("maskedMobile")
    private String maskedMobile;

    @JsonProperty("resendAfterSeconds")
    private Long resendAfterSeconds;

    @JsonProperty("errorCode")
    private String errorCode;
}
