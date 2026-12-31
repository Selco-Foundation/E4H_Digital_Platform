package org.egov.activity.web.models.reportversion;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.egov.common.contract.response.ResponseInfo;

import java.util.List;

/** Differences between two report versions; every section is empty, never null, when nothing changed. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReportVersionDiff {

    @JsonProperty("ResponseInfo")
    private ResponseInfo responseInfo;

    /** Null only when the facility has no version at all. */
    @JsonProperty("fromVersion")
    private Integer fromVersion;

    /** Null only when the facility has no version at all. */
    @JsonProperty("toVersion")
    private Integer toVersion;

    @Builder.Default
    @JsonProperty("bom")
    private List<FieldChange> bom = List.of();

    @Builder.Default
    @JsonProperty("additionalDetails")
    private List<FieldChange> additionalDetails = List.of();

    @Builder.Default
    @JsonProperty("assets")
    private List<AssetChange> assets = List.of();

    @Builder.Default
    @JsonProperty("documents")
    private List<DocumentChange> documents = List.of();

    /** before is null for an added field, after is null for a removed one. */
    public record FieldChange(@JsonProperty("path") String path,
                              @JsonProperty("before") Object before,
                              @JsonProperty("after") Object after) {
    }

    public enum ChangeType { ADDED, REMOVED, MODIFIED }

    public record AssetChange(@JsonProperty("assetId") String assetId,
                              @JsonProperty("assetTypeID") String assetTypeID,
                              @JsonProperty("change") ChangeType change,
                              @JsonProperty("fields") List<FieldChange> fields) {
    }

    /** fileStoreIds added and removed for one documentType. */
    public record DocumentChange(@JsonProperty("documentType") String documentType,
                                 @JsonProperty("added") List<String> added,
                                 @JsonProperty("removed") List<String> removed) {
    }
}
