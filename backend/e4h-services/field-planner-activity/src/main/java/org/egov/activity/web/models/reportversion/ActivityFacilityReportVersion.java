package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** One submission of an activity facility's installation report (table activity_facility_report_version). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ActivityFacilityReportVersion {

    @JsonProperty("id")
    private String id;

    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("activityFacilityId")
    private String activityFacilityId;

    /** 1, 2, 3... per activity facility. Assigned by the persister on insert, so null until read back. */
    @JsonProperty("version")
    private Integer version;

    @JsonProperty("action")
    private String action;

    @JsonProperty("submittedBy")
    private String submittedBy;

    @JsonProperty("submittedAt")
    private Long submittedAt;

    @JsonProperty("processInstanceId")
    private String processInstanceId;

    /** Null when only the list of versions was read. */
    @JsonProperty("reportData")
    private ReportData reportData;

    /** Null when only the list of versions was read. */
    @JsonProperty("documents")
    private List<ReportDocument> documents;
}
