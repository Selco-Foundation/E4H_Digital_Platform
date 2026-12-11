package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class EgovOtpResponse {
    @JsonProperty("responseInfo")
    private ResponseInfo responseInfo;
    private EgovOtp otp;
}
