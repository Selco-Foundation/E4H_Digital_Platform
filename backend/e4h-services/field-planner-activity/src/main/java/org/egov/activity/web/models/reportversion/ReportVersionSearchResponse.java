package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

public record ReportVersionSearchResponse(@JsonProperty("ResponseInfo") ResponseInfo responseInfo,
                                          @JsonProperty("reportVersions") List<ReportVersionSummary> reportVersions) {
}
