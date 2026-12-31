package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

/** Content of an installation report at the time it was submitted (column report_data). */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportData {

    /** Copy of bom.data. */
    @JsonProperty("bom")
    private Map<String, Object> bom;

    /** One entry per asset, each carrying the assetId it is matched by from one version to the next. */
    @JsonProperty("assets")
    private List<Map<String, Object>> assets;

    /** Copy of facility_activities.additional_details. */
    @JsonProperty("additionalDetails")
    private Map<String, Object> additionalDetails;
}
