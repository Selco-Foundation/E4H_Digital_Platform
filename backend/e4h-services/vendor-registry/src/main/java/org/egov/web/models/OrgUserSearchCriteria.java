package org.egov.web.models;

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
public class OrgUserSearchCriteria {

    @JsonProperty("ids")
    private @Valid List<String> id = null;

    @JsonProperty("userIds")
    private @Valid List<String> userId = null;

    @JsonProperty("organizationIds")
    private @Valid List<String> organizationId = null;

    @JsonProperty("tenantId")
    private String tenantId;

    /**
     * Optional free-text "contains" search, case-insensitive, over the name and code of the
     * organisation the user belongs to. eg_org_user stores no plain-text user name, username or
     * mobile (those live on the HRMS/egov-user record), so they are not covered.
     */
    @JsonProperty("searchText")
    private String searchText;

}
