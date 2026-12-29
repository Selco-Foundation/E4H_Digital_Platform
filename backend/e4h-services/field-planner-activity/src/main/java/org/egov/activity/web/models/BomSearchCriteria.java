package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.validation.annotation.Validated;

import java.util.List;


/**
 * Encapsulates all parameters for building a project search query.
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class BomSearchCriteria {

    @JsonProperty("ids")
    private @Valid List<String> ids = null;

    @JsonProperty("facilityIds")
    private @Valid List<String> facilityId = null;

    @JsonProperty("activityFacilityIds")
    private @Valid List<String> activityFacilityId = null;

    @JsonProperty("statuses")
    private @Valid List<String> name = null;

    @JsonProperty("assignUser")
    private String assignUser = null;

    /** Free text matched (contains, case-insensitive) against the BOM name. Blank means no text filter. */
    @JsonProperty("searchText")
    private String searchText = null;

    private String tenantId;

    private boolean isActive;

    private boolean isCountQuery;
}
