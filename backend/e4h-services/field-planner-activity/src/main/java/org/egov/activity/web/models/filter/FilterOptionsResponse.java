package org.egov.activity.web.models.filter;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/** Values of the mobile Filter sheet, limited to what occurs in the caller's assigned installations. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FilterOptionsResponse {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    @JsonProperty("projects")
    private List<ProjectOption> projects;

    @JsonProperty("systemTypes")
    private List<String> systemTypes;

    @JsonProperty("districts")
    private List<BoundaryOption> districts;

    @JsonProperty("blocks")
    private List<BoundaryOption> blocks;
}
