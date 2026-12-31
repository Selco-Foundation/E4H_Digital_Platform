package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.springframework.validation.annotation.Validated;

/**
 * Outcome of regenerating one INSTALLATION_REPORT_BOM document. A failure never stops the batch:
 * the row carries its own error and the remaining documents are still processed.
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportRegenerateResult {

    public enum Status { REGENERATED, FAILED }

    @JsonProperty("documentUid")
    private String documentUid = null;

    @JsonProperty("activityFacilityId")
    private String activityFacilityId = null;

    @JsonProperty("facilityName")
    private String facilityName = null;

    @JsonProperty("systemType")
    private String systemType = null;

    @JsonProperty("processInstanceId")
    private String processInstanceId = null;

    @JsonProperty("oldFileStoreId")
    private String oldFileStoreId = null;

    @JsonProperty("newFileStoreId")
    private String newFileStoreId = null;

    @JsonProperty("status")
    private Status status = null;

    @JsonProperty("error")
    private String error = null;

    /** The single UPDATE for this row. Null on a failure and on a dry run. */
    @JsonProperty("updateStatement")
    private String updateStatement = null;
}
