package org.egov.activity.web.models.summary;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.Map;

/** Every count the mobile Installation tab needs, over the rows /_search would return to the caller. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ActivitySummaryResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** All activity facilities in the caller's scope, whatever their status. */
    @JsonProperty("total")
    private long total;

    /** Distinct projects of those activity facilities. Null when field-planner could not resolve them. */
    @JsonProperty("projectCount")
    private Integer projectCount;

    /** Raw count per workflow status, so the app can regroup without a backend change. */
    @JsonProperty("statusCounts")
    private Map<String, Long> statusCounts;

    @JsonProperty("installation")
    private InstallationStatusSummary installation;

    /** Only for a supervisor (INSTALLATION_REPORT_PART_B_EDITOR). */
    @JsonProperty("supervisor")
    private SupervisorStatusSummary supervisor;
}
