package org.egov.im.web.models;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.validator.constraints.SafeHtml;

import jakarta.validation.constraints.NotNull;
import java.util.Set;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RequestSearchCriteria {

    @SafeHtml
    @JsonProperty("tenantId")
    private String tenantId;

    @JsonProperty("tenantIds")
    private Set<String> tenantIds;

    @JsonProperty("serviceCode")
    private Set<String> serviceCode;

    @JsonProperty("applicationStatus")
    private Set<String> applicationStatus;
    
    @JsonProperty("phcType")
    private Set<String> phcType;

    @JsonProperty("phcSubType")
    private Set<String> phcSubType;

    @SafeHtml
    @JsonProperty("mobileNumber")
    private String mobileNumber;

    @SafeHtml
    @JsonProperty("boundaryCode")
    private String boundaryCode;

    @SafeHtml
    @JsonProperty("systemFunctional")
    private String systemFunctional;

    @SafeHtml
    @JsonProperty("incidentId")
    private String incidentId;

    @JsonProperty("incidentType")
    private Set<String> incidentType;

    @JsonProperty("incidentSubType")
    private Set<String> incidentSubType;

    @JsonProperty("component")
    private Set<String> component;

    @JsonProperty("district")
    private String district;

    @JsonProperty("block")
    private String block;
    
    @JsonProperty("sortBy")
    private SortBy sortBy;

    @JsonProperty("sortOrder")
    private SortOrder sortOrder;
  
    @JsonProperty("locality")
    private Set<String> locality;

    @JsonProperty("ids")
    private Set<String> ids;

    @JsonProperty("fromDate")
    private Long fromDate;

    @JsonProperty("toDate")
    private Long toDate;

    @JsonProperty("slaDeltaMaxLimit")
    private Long slaDeltaMaxLimit;

    @JsonProperty("slaDeltaMinLimit")
    private Long slaDeltaMinLimit;

    /**
     * When set, only incidents where (currentTime - COALESCE(filedDate, createdTime)) >= this value (ms) are returned.
     * Used e.g. for theft notification threshold.
     */
    @JsonProperty("filedDateThresholdMs")
    private Long filedDateThresholdMs;

    /**
     * Free-text "contains" search, case-insensitive, over the complaint number, the comments and
     * the facility name. Optional; when blank no condition is added.
     */
    @JsonProperty("searchText")
    private String searchText;

    @JsonProperty("limit")
    private Integer limit;

    @JsonProperty("offset")
    private Integer offset;

    @JsonIgnore
    private Set<String> userIds;

    @JsonIgnore
    private Boolean isPlainSearch;


    public enum SortOrder {
        ASC,
        DESC
    }

    public enum SortBy {
        locality,
        applicationStatus,
        incidentId
    }

    @SafeHtml
    @JsonProperty("accountId")
    private String accountId;

    public boolean isEmpty(){
        return (this.tenantId==null && this.serviceCode==null && this.mobileNumber==null && this.incidentId==null
        && this.applicationStatus==null && this.ids==null && this.userIds==null && this.locality==null);
    }

}
