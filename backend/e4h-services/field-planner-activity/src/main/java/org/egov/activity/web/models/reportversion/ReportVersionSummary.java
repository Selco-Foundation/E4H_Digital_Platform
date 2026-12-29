package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;

/** A version as listed by report-versions/_search, without its content. */
public record ReportVersionSummary(@JsonProperty("version") Integer version,
                                   @JsonProperty("action") String action,
                                   @JsonProperty("submittedBy") String submittedBy,
                                   @JsonProperty("submittedAt") Long submittedAt) {
}
