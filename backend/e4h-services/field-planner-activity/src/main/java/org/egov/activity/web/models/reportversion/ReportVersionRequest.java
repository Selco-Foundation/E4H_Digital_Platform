package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;

/** Body of report-versions/_search and report-versions/_diff. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportVersionRequest {

    @JsonProperty("RequestInfo")
    @NotNull
    @Valid
    private RequestInfo requestInfo;

    @JsonProperty("criteria")
    @NotNull
    @Valid
    private ReportVersionCriteria criteria;
}
