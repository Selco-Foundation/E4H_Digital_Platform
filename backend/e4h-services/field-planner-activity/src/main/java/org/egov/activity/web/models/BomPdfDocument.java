package org.egov.activity.web.models;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BomPdfDocument {

    @JsonProperty("documentType")
    private String documentType;

    @JsonProperty("documentName")
    private String documentName;

    @JsonProperty("fileStoreIds")
    private List<String> fileStoreIds;

    /**
     * Line printed under the image heading: "N/A" when the image was skipped through its ICC
     * toggle, otherwise a single space - pdf-service substitutes "NA" for an empty value.
     */
    @JsonProperty("naText")
    private String naText;
}
