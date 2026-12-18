package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportDownloadItem {

    @JsonProperty("activityFacilityId")
    private String activityFacilityId;

    @JsonProperty("facilityName")
    private String facilityName;

    @JsonProperty("filestoreId")
    private String filestoreId;

    @JsonProperty("projectId")
    private String projectId;

    @JsonProperty("projectName")
    private String projectName;

    /** Time of the APPROVED_BY_QC_SPOC transition, epoch ms. */
    @JsonProperty("approvedAt")
    private Long approvedAt;
}
