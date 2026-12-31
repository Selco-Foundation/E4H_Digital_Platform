package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.request.RequestInfo;
import org.springframework.validation.annotation.Validated;

import java.util.List;

/**
 * Backfill request: regenerate the INSTALLATION_REPORT_BOM PDFs named by their documentUid with
 * the current pdf-service templates.
 * <p>
 * The documentUids are passed in rather than discovered by the service so that the batch and the
 * UPDATE statements handed to the DBA act on exactly the same, frozen set of rows - take them
 * from eg_wf_document_v2 (documenttype = 'INSTALLATION_REPORT_BOM').
 */
@Validated
@Data
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class InstallationReportRegenerateRequest {

    @JsonProperty("RequestInfo")
    private @NotNull @Valid RequestInfo requestInfo = null;

    /** eg_wf_document_v2.documentuid values, shaped BOM-&lt;activityFacilityId&gt;-&lt;epochMillis&gt;. */
    @JsonProperty("documentUids")
    private @NotEmpty List<String> documentUids = null;

    @JsonProperty("tenantId")
    private String tenantId = null;

    /**
     * Generate the PDFs but return no SQL. Defaults to true: a caller has to ask explicitly before
     * this hands out statements that change production rows.
     */
    @JsonProperty("dryRun")
    private Boolean dryRun = null;
}
