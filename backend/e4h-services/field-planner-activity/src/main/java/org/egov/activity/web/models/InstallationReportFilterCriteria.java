package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Filters of the technician's "Download reports" screen. Every field is optional; an absent or
 * empty one does not filter.
 */
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportFilterCriteria {

    /** Earliest approval time (APPROVED_BY_QC_SPOC transition), epoch ms, inclusive. */
    @JsonProperty("approvedFrom")
    private Long approvedFrom;

    /** Latest approval time, epoch ms, inclusive. */
    @JsonProperty("approvedTo")
    private Long approvedTo;

    @JsonProperty("projectIds")
    private List<String> projectIds;

    /** District boundary codes, e.g. India_Karnataka_Tumkur: every facility under them matches. */
    @JsonProperty("districtCodes")
    private List<String> districtCodes;
}
