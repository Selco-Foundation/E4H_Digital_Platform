package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/**
 * {@code totalCount} is what _count returned for the same criteria. {@code reports} can be shorter:
 * by {@code missingReportCount} approved facilities that carry no generated report, and when
 * {@code truncated} is true, because the list stops at the configured maximum.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportDownloadResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("reports")
    private List<InstallationReportDownloadItem> reports;

    @JsonProperty("totalCount")
    private int totalCount;

    @JsonProperty("missingReportCount")
    private int missingReportCount;

    @JsonProperty("truncated")
    private boolean truncated;
}
