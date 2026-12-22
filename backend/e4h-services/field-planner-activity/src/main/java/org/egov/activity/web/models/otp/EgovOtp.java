package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Token object of the egov-otp service (/otp/v1/_create and /otp/v1/_validate). */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class EgovOtp {
    private String otp;
    @JsonProperty("UUID")
    private String uuid;
    private String identity;
    private String tenantId;
    @JsonProperty("isValidationSuccessful")
    private boolean validationSuccessful;
}
