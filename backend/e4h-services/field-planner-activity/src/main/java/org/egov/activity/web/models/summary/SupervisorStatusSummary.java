package org.egov.activity.web.models.summary;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/** Supervisor groups of the Installation tab. Statuses per group: see {@link org.egov.activity.service.ActivitySummaryService}. */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class SupervisorStatusSummary {

    @JsonProperty("forReview")
    private long forReview;

    @JsonProperty("assignedToMe")
    private long assignedToMe;

    @JsonProperty("submitted")
    private long submitted;

    @JsonProperty("rejectedByQc")
    private long rejectedByQc;

    @JsonProperty("approvedByQc")
    private long approvedByQc;
}
