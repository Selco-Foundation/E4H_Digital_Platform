package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class EgovOtpRequest {
    @JsonProperty("RequestInfo")
    private RequestInfo requestInfo;
    private EgovOtp otp;
}
