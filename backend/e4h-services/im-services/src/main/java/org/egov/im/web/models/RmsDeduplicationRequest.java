package org.egov.im.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import io.swagger.annotations.ApiModel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;
import org.egov.common.contract.request.RequestInfo;
import org.hibernate.validator.constraints.SafeHtml;
import org.springframework.validation.annotation.Validated;

/**
 * Asks whether an RMS alert for a facility would duplicate a ticket that is already open there
 */
@ApiModel(description = "Asks whether an RMS alert for a facility would duplicate a ticket that is already open there")
@Validated

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class RmsDeduplicationRequest {

        @NotNull
        @JsonProperty("RequestInfo")
        private RequestInfo requestInfo = null;

        @NotBlank
        @SafeHtml
        @JsonProperty("tenantId")
        private String tenantId;

        /** Registry facility id, matched against eg_incident_v2.facilityid. */
        @NotBlank
        @SafeHtml
        @JsonProperty("facilityId")
        private String facilityId;

        /** RMS alert sub-type, e.g. SHUTDOWN, LOW_GENERATION, VOLTAGE_VARIATION_REVERSE. */
        @NotBlank
        @SafeHtml
        @JsonProperty("alertSubType")
        private String alertSubType;
}
