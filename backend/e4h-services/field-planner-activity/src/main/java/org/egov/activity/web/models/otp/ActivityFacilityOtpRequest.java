package org.egov.activity.web.models.otp;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.validation.annotation.Validated;

/**
 * Body of _generate-otp, _resend-otp and _validate-otp. {@code otp} is only read by _validate-otp.
 * {@code tenantId} is optional and defaults to the caller's tenant.
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ActivityFacilityOtpRequest {

    @JsonProperty("RequestInfo")
    private @NotNull @Valid RequestInfo requestInfo;

    @JsonProperty("activityFacilityId")
    private @NotBlank @Size(max = 64) String activityFacilityId;

    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("otp")
    @Size(max = 128)
    private String otp;
}
