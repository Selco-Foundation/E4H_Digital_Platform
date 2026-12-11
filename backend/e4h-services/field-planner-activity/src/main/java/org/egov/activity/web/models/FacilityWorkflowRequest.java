package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class FacilityWorkflowRequest {
    @JsonProperty("RequestInfo")
    @NotNull
    private RequestInfo requestInfo;

    @JsonProperty("activityFacilityId")
    @NotNull
    private String activityFacilityId;

    /**
     * Manufacturer invoice number. Optional: only report submissions carry it, so approve/reject
     * calls must not be refused for its absence. When present it is stored on the activity
     * facility's additionalDetails and printed in the BOM installation report header.
     */
    @JsonProperty("invoiceNumber")
    private String invoiceNumber;

    @JsonProperty
    private Workflow workflow;

    @JsonProperty("transactions")
    private List<Transaction> transactions;
}

