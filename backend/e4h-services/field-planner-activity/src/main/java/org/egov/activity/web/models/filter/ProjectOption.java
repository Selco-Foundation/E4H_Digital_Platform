package org.egov.activity.web.models.filter;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProjectOption {

    @JsonProperty("id")
    private String id;

    /** Project name from field-planner; the id when the name is unknown. */
    @JsonProperty("name")
    private String name;
}
