package org.egov.activity.service;

import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportData;
import org.egov.activity.web.models.reportversion.ReportDocument;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.AssetChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.ChangeType;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.DocumentChange;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.FieldChange;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ReportDiffServiceTest {

    private final ReportDiffService service = new ReportDiffService();

    private static ActivityFacilityReportVersion version(int number, ReportData data, ReportDocument... documents) {
        return ActivityFacilityReportVersion.builder().version(number).reportData(data)
                .documents(List.of(documents)).build();
    }

    private ReportVersionDiff diffBom(Map<String, Object> before, Map<String, Object> after) {
        return service.diff(version(1, ReportData.builder().bom(before).build()),
                version(2, ReportData.builder().bom(after).build()));
    }

    private ReportVersionDiff diffAssets(List<Map<String, Object>> before, List<Map<String, Object>> after) {
        return service.diff(version(1, ReportData.builder().assets(before).build()),
                version(2, ReportData.builder().assets(after).build()));
    }

    @Test
    @DisplayName("should report modified, added and removed fields")
    void fieldChanges() {
        ReportVersionDiff diff = diffBom(Map.of("make", "A", "old", "x"), Map.of("make", "B", "new", "y"));

        assertEquals(1, diff.getFromVersion());
        assertEquals(2, diff.getToVersion());
        assertEquals(3, diff.getBom().size());
        assertTrue(diff.getBom().containsAll(List.of(new FieldChange("make", "A", "B"),
                new FieldChange("old", "x", null), new FieldChange("new", null, "y"))));
    }

    @Test
    @DisplayName("should give nested objects a dotted path and index arrays")
    void nestedPaths() {
        ReportVersionDiff diff = service.diff(
                version(1, ReportData.builder().additionalDetails(Map.of("panel", Map.of("count", 10),
                        "rows", List.of(Map.of("v", 1), Map.of("v", 2)))).build()),
                version(2, ReportData.builder().additionalDetails(Map.of("panel", Map.of("count", 12),
                        "rows", List.of(Map.of("v", 1), Map.of("v", 3)))).build()));

        assertEquals(2, diff.getAdditionalDetails().size());
        assertTrue(diff.getAdditionalDetails().containsAll(List.of(
                new FieldChange("panel.count", 10, 12), new FieldChange("rows[1].v", 2, 3))));
        assertTrue(diff.getBom().isEmpty());
    }

    @Test
    @DisplayName("should ignore surrounding spaces, number formatting and audit fields")
    void ignoredDifferences() {
        assertTrue(diffBom(
                Map.of("cable", "16 Sq.mm ", "qty", 10, "auditDetails", Map.of("lastModifiedTime", 1),
                        "last_modified_by", "u1"),
                Map.of("cable", "16 Sq.mm", "qty", 10.0, "auditDetails", Map.of("lastModifiedTime", 2),
                        "last_modified_by", "u2")).getBom().isEmpty());
    }

    @Test
    @DisplayName("should match assets by id whatever their order")
    void assetChanges() {
        ReportVersionDiff diff = diffAssets(
                List.of(Map.of("assetId", "a1", "assetTypeID", "PANEL", "serialNumber", "X1"),
                        Map.of("assetId", "a2", "assetTypeID", "BATTERY", "serialNumber", "B1"),
                        Map.of("assetId", "same", "assetTypeID", "PANEL", "serialNumber", "S")),
                List.of(Map.of("assetId", "same", "assetTypeID", "PANEL", "serialNumber", "S"),
                        Map.of("assetId", "a3", "assetTypeID", "INVERTER"),
                        Map.of("assetId", "a1", "assetTypeID", "PANEL", "serialNumber", "X2")));

        assertEquals(List.of(
                new AssetChange("a1", "PANEL", ChangeType.MODIFIED, List.of(new FieldChange("serialNumber", "X1", "X2"))),
                new AssetChange("a3", "INVERTER", ChangeType.ADDED,
                        List.of(new FieldChange("assetTypeID", null, "INVERTER")))),
                diff.getAssets().stream().filter(change -> change.change() != ChangeType.REMOVED).toList());
        AssetChange removed = diff.getAssets().stream()
                .filter(change -> change.change() == ChangeType.REMOVED).findFirst().orElseThrow();
        assertEquals("a2", removed.assetId());
        assertEquals("BATTERY", removed.assetTypeID());
        assertTrue(removed.fields().contains(new FieldChange("serialNumber", "B1", null)));
    }

    @Test
    @DisplayName("should report a replaced photo as removed and added, per document type")
    void replacedPhoto() {
        ReportVersionDiff diff = service.diff(
                version(1, null, new ReportDocument("INSTALLATION_IMAGE-1", "fs-3"),
                        new ReportDocument("INSTALLATION_IMAGE-2", "fs-4")),
                version(2, null, new ReportDocument("INSTALLATION_IMAGE-2", "fs-4"),
                        new ReportDocument("INSTALLATION_IMAGE-1", "fs-9")));

        assertEquals(List.of(new DocumentChange("INSTALLATION_IMAGE-1", List.of("fs-9"), List.of("fs-3"))),
                diff.getDocuments());
    }
}
