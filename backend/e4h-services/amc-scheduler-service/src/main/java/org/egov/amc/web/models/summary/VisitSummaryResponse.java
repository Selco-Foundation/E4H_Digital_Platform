package org.egov.amc.web.models.summary;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.Map;

/**
 * Every count the mobile AMC tab needs, over the visits /v1/visit/_search returns to the caller.
 * Statuses per group: see {@link org.egov.amc.service.ScheduledVisitSummaryService}.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class VisitSummaryResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** All visits in the caller's scope, whatever their status. */
    @JsonProperty("total")
    private long total;

    @JsonProperty("due")
    private long due;

    @JsonProperty("assigned")
    private long assigned;

    /** Open visits past their date (the search's delayed=true rule); overlaps the status groups. */
    @JsonProperty("delayed")
    private long delayed;

    @JsonProperty("pendingApproval")
    private long pendingApproval;

    /** PENDING_OTP_APPROVAL: waiting for the facility's confirmation code. */
    @JsonProperty("pendingCode")
    private long pendingCode;

    @JsonProperty("rejected")
    private long rejected;

    @JsonProperty("approved")
    private long approved;

    /** Raw count per visit status, so the app can regroup without a backend change. */
    @JsonProperty("statusCounts")
    private Map<String, Long> statusCounts;
}
