package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class InstallationReportRegenerateResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("Results")
    private List<InstallationReportRegenerateResult> results;

    @JsonProperty("TotalCount")
    private Integer totalCount;

    @JsonProperty("RegeneratedCount")
    private Integer regeneratedCount;

    @JsonProperty("FailedCount")
    private Integer failedCount;

    @JsonProperty("DryRun")
    private Boolean dryRun;

    /**
     * Snapshot + UPDATE + verification + rollback, ready for the DB administrator to run.
     * Null on a dry run.
     */
    @JsonProperty("SqlScript")
    private String sqlScript;
}
