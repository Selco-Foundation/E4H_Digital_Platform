package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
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
public class ActivityFacilitySearchCriteria {

    @JsonProperty("ids")
    private @Valid List<String> ids = null;

    @JsonProperty("fieldPlanIds")
    private @Valid List<String> fieldPlanId = null;

    @JsonProperty("facilityIds")
    private @Valid List<String> facilityId = null;

    @JsonProperty("activityIds")
    private @Valid List<String> activityId = null;

    @JsonProperty("activityCodes")
    private @Valid List<String> activityCodes = null;

    @JsonProperty("statuses")
    private @Valid List<String> statuses = null;

    @JsonProperty("assignedToMe")
    private String assignedToMe = null;

    @JsonProperty("assignedUserId")
    private String assignedUserId = null;

    /**
     * Only facilities whose plan activity is assigned to the caller under one of these roles.
     *
     * A screen that works as one role sends it, so a caller who also holds other roles sees only
     * that role's rows there. It narrows and never widens: it applies on top of the usual scope,
     * and to project managers and facility admins too. test
     */
    @JsonProperty("assignedRoles")
    private @Valid List<String> assignedRoles = null;

    @JsonProperty("facilityName")
    private @Valid String facilityName = null;

    /**
     * Free text matched (contains, case-insensitive) against facility name, HFR ID, NIN ID and
     * activity name. Absent or blank means no text filter.
     */
    @JsonProperty("searchText")
    private String searchText = null;

    @JsonProperty("boundaryCodes")
    private @Valid List<String> boundaryCodes = null;

    /**
     * Window on completed_at (epoch ms, both ends inclusive), the time of the last workflow
     * transition. For a row in a final status such as APPROVED_BY_QC_SPOC, that is the time of
     * the approval itself, unlike last_modified_time.
     */
    @JsonProperty("completedFrom")
    private Long completedFrom = null;

    @JsonProperty("completedTo")
    private Long completedTo = null;

    /**
     * Window on the assignment date (epoch ms, both ends inclusive), e.g. the last 7 days or 3
     * months. The assignment date is the activity facility's own created_time, the
     * auditDetails.createdTime returned by /_search.
     */
    @JsonProperty("assignedFrom")
    private Long assignedFrom = null;

    @JsonProperty("assignedTo")
    private Long assignedTo = null;

    /**
     * Projects of the Filter sheet. Resolved to their installation plans (field-planner) by the
     * /_search controller and applied as a fieldPlanId filter; never read by the query builder.
     */
    @JsonProperty("projectIds")
    private @Valid List<String> projectIds = null;

    /** System types (activity facility additionalDetails.systemType) of the Filter sheet. */
    @JsonProperty("systemTypes")
    private @Valid List<String> systemTypes = null;

    /**
     * Set when projectIds resolved to no installation plan within the fieldPlanId filter: the
     * search must then return nothing rather than drop the filter. Server-side only.
     */
    @JsonIgnore
    private boolean noProjectMatch;

    /**
     * Sort key for /_search: lastModifiedTime (the default), facilityName or districtName.
     * An unrecognised value falls back to lastModifiedTime rather than failing the search, so a
     * client sending a key this version does not know still gets its page.
     */
    @JsonProperty("sort_by")
    private String sortBy = null;

    /**
     * Sort direction for {@link #sortBy}: ASC or DESC. Defaults to DESC when not specified.
     */
    @JsonProperty("sort_direction")
    private String sortDirection = null;

    private String tenantId;

    private boolean isActive;

    private boolean isCountQuery;
}
