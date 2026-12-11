package org.egov.activity.web.models.summary;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Installation tab counts. Statuses per group: see {@link org.egov.activity.service.ActivitySummaryService}. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationStatusSummary {

    @JsonProperty("due")
    private long due;

    @JsonProperty("assigned")
    private long assigned;

    @JsonProperty("pendingApproval")
    private long pendingApproval;

    @JsonProperty("rejected")
    private long rejected;

    @JsonProperty("approved")
    private long approved;
}
