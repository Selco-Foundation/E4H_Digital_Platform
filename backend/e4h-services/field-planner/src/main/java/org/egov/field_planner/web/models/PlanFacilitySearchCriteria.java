package org.egov.field_planner.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PlanFacilitySearchCriteria {

    @JsonProperty("planId")
    @NotNull
    private String planId;

    @JsonProperty("filters")
    private PlanFacilityFilters filters;

    /** Optional case-insensitive "contains" search over the facility name. */
    @JsonProperty("searchText")
    private String searchText;

    @JsonProperty("exportAll")
    private Boolean exportAll;

    @JsonProperty("includeResponseSummary")
    private Boolean includeResponseSummary;
}
