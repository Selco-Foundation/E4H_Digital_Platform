package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;

/** A photo or attachment of a submitted report, as kept in a report version. */
public record ReportDocument(@JsonProperty("documentType") String documentType,
                             @JsonProperty("fileStoreId") String fileStoreId) {
}
