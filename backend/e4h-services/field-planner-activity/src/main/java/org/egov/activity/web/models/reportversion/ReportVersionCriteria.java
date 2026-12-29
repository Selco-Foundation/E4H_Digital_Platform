package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportVersionCriteria {

    @JsonProperty("activityFacilityId")
    @NotBlank
    private String activityFacilityId;

    @JsonProperty("tenantId")
    @NotBlank
    private String tenantId;

    /** Only read by _diff. Absent: the first version. */
    @JsonProperty("fromVersion")
    private Integer fromVersion;

    /** Only read by _diff. Absent: the latest version. */
    @JsonProperty("toVersion")
    private Integer toVersion;
}
