package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/** Kafka payload read by egov-persister to store report versions. */
public record ReportVersionPersistRequest(
        @JsonProperty("reportVersions") List<ActivityFacilityReportVersion> reportVersions) {
}
