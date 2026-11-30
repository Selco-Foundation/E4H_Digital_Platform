package org.egov.project.web.models;

import lombok.Getter;
import lombok.Setter;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.egov.common.models.project.ProjectSearchRequest;

import java.util.List;

@Getter
@Setter
public class ExtendedProjectSearchRequest extends ProjectSearchRequest {
    
    @JsonProperty("workflowStatus")
    private List<String> workflowStatus;

    /**
     * The My Projects search box: text matched anywhere, case-insensitively, in the project's name
     * (its ID as users see it), its project type, or its state's name. Separate from
     * Project.name and Project.projectTypeId, which other callers rely on as they are.
     */
    @JsonProperty("searchText")
    private String searchText;
}
