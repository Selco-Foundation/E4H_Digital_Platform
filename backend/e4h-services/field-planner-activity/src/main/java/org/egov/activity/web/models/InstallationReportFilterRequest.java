package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.validation.annotation.Validated;

/** Body of installation-report/_count and installation-report/_download. */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportFilterRequest {

    @JsonProperty("RequestInfo")
    private @NotNull @Valid RequestInfo requestInfo;

    @JsonProperty("criteria")
    private @Valid InstallationReportFilterCriteria criteria;
}
