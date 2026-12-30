package db.migration.main;

import com.fasterxml.jackson.databind.ObjectMapper;
import db.migration.main.V20261230120000__migrate_ticket_issue_types_by_reporter_type.IssueTypeMapping;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static db.migration.main.V20261230120000__migrate_ticket_issue_types_by_reporter_type.labelsByTarget;
import static db.migration.main.V20261230120000__migrate_ticket_issue_types_by_reporter_type.labelsOfKeptCodes;
import static db.migration.main.V20261230120000__migrate_ticket_issue_types_by_reporter_type.loadMappings;
import static db.migration.main.V20261230120000__migrate_ticket_issue_types_by_reporter_type.validate;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TicketIssueTypeMigrationMappingTest {

    @Test
    void shippedMappingLoadsAndOnlyCoversHcrAndCrm() throws Exception {
        List<IssueTypeMapping> mappings = loadMappings(new ObjectMapper());

        assertFalse(mappings.isEmpty());
        assertTrue(mappings.stream().allMatch(m -> m.getReporterType().equals("HCR") || m.getReporterType().equals("CRM")));
        assertTrue(mappings.stream().anyMatch(m -> "ADDITIONAL SUPPORT".equals(m.getNewType())));
    }

    @Test
    void refusesAnOldCodeMappedTwice() {
        List<IssueTypeMapping> mappings = List.of(
                row("CRM", "BATTERY", "Old", "BATTERY", "New"),
                row("CRM", "BATTERY", "Old", "BATTERY", "Other"));

        assertThrows(IllegalStateException.class, () -> validate(mappings));
    }

    @Test
    void refusesANewCodeThatIsAlsoAnOldCode() {
        List<IssueTypeMapping> mappings = List.of(
                row("HCR", "BATTERY", "A", "BATTERY", "B"),
                row("HCR", "BATTERY", "B", "BATTERY", "C"));

        assertThrows(IllegalStateException.class, () -> validate(mappings));
    }

    @Test
    void allowsAKeptCodeToBeAnotherCodesTarget() {
        IssueTypeMapping kept = row("CRM", "BATTERY", "Other", null, null);
        kept.setKeep(true);

        validate(List.of(kept, row("CRM", "BATTERY", "Old", "BATTERY", "Other")));
    }

    @Test
    void refusesACodeBothKeptAndMoved() {
        IssueTypeMapping kept = row("CRM", "BATTERY", "Old", null, null);
        kept.setKeep(true);

        assertThrows(IllegalStateException.class, () -> validate(List.of(kept, row("CRM", "BATTERY", "Old", "BATTERY", "New"))));
    }

    @Test
    void allowsTheSameCodeForDifferentReporterTypes() {
        validate(List.of(
                row("HCR", "BATTERY", "A", "BATTERY", "B"),
                row("CRM", "BATTERY", "B", "BATTERY", "C")));
    }

    @Test
    void refusesRmsRowsAndLowerCaseOldTypes() {
        assertThrows(IllegalStateException.class, () -> validate(List.of(row("RMS", "BATTERY", "A", "BATTERY", "B"))));
        assertThrows(IllegalStateException.class, () -> validate(List.of(row("CRM", "Battery", "A", "BATTERY", "B"))));
        assertThrows(IllegalStateException.class, () -> validate(List.of(row("CRM", "BATTERY", "A", "BATTERY", " "))));
    }

    @Test
    void labelsFallBackToTheCodes() {
        IssueTypeMapping labelled = row("CRM", "PANEL", "A", "PANEL", "Broken");
        labelled.setNewTypeLabel("Solar Panel");
        labelled.setNewSubTypeLabel("Broken");

        Map<List<String>, List<String>> labels = labelsByTarget(List.of(labelled, row("CRM", "GRID", "A", "GRID", "Other")));

        assertEquals(List.of("Solar Panel", "Broken"), labels.get(List.of("PANEL", "Broken")));
        assertEquals(List.of("GRID", "Other"), labels.get(List.of("GRID", "Other")));
    }

    @Test
    void shippedMappingLabelsEveryMovedRow() throws Exception {
        List<IssueTypeMapping> moved = loadMappings(new ObjectMapper()).stream().filter(m -> !m.isKeep()).toList();

        assertFalse(moved.isEmpty());
        assertTrue(moved.stream().allMatch(m -> !isBlank(m.getNewTypeLabel()) && !isBlank(m.getNewSubTypeLabel())),
                "every moved row carries the final labels");
    }

    @Test
    void shippedMappingMovesCrmShadeToLowGeneration() throws Exception {
        IssueTypeMapping shade = loadMappings(new ObjectMapper()).stream()
                .filter(m -> m.getReporterType().equals("CRM") && m.getOldType().equals("PANEL")
                        && m.getOldSubType().equals("ShadePanel"))
                .findFirst().orElseThrow();

        assertEquals(List.of("PANEL", "LowGeneration", "Low Generation"),
                List.of(shade.getNewType(), shade.getNewSubType(), shade.getNewSubTypeLabel()));
    }

    @Test
    void shippedMappingMovesComponentTheftToTheTheftType() throws Exception {
        List<IssueTypeMapping> mappings = loadMappings(new ObjectMapper());

        assertEquals(List.of("Theft", "TheftBattery"), target(mappings, "CRM", "BATTERY", "Theft"));
        assertEquals(List.of("Theft", "TheftOther"), target(mappings, "CRM", "EARTHING CONNECTION", "Theft"));
        assertEquals(List.of("Theft", "THEFT_SOLAR_PANEL"), target(mappings, "HCR", "PANEL", "Theft"));
        assertEquals(List.of("Theft", "THEFT_CABLE"), target(mappings, "HCR", "EARTHING PIT", "theft"));
        assertEquals(List.of("Theft", "THEFT_OTHER"), target(mappings, "HCR", "GIPB", "Theft"));
    }

    @Test
    void shippedMappingMovesLowercaseOtherLikeItsTwin() throws Exception {
        List<IssueTypeMapping> mappings = loadMappings(new ObjectMapper());

        assertEquals(List.of("GIPB", "others"), target(mappings, "CRM", "GIPB", "other"));
        assertEquals(List.of("INVERTER", "Other"), target(mappings, "CRM", "INVERTER", "other"));
        assertEquals(target(mappings, "HCR", "GIPB", "others"), target(mappings, "HCR", "GIPB", "other"));
        assertEquals(target(mappings, "HCR", "INVERTER", "Other"), target(mappings, "HCR", "INVERTER", "other"));
    }

    @Test
    void shippedMappingLeavesRmsDeviceNoCommunicationAndOther() throws Exception {
        List<IssueTypeMapping> mappings = loadMappings(new ObjectMapper());

        for (String reporterType : List.of("CRM", "HCR")) {
            for (String subType : List.of("NoCommunication", "other")) {
                assertTrue(mappings.stream().noneMatch(m -> m.getReporterType().equals(reporterType)
                        && m.getOldType().equals("RMS DEVICE") && m.getOldSubType().equals(subType)));
            }
        }
    }

    private static List<String> target(List<IssueTypeMapping> mappings, String reporterType, String oldType, String oldSubType) {
        IssueTypeMapping m = mappings.stream()
                .filter(x -> x.getReporterType().equals(reporterType) && x.getOldType().equals(oldType)
                        && x.getOldSubType().equals(oldSubType) && !x.isKeep())
                .findFirst().orElseThrow();
        return List.of(m.getNewType(), m.getNewSubType());
    }

    @Test
    void shippedMappingRelabelsKeptFinalCodesButNotRemovedOnes() throws Exception {
        Map<List<String>, List<String>> kept = labelsOfKeptCodes(loadMappings(new ObjectMapper()));

        assertEquals(List.of("Array Junction Box", "Burnt/Damaged"), kept.get(List.of("CRM", "ARRAY JUNCTION BOX", "burned")));
        assertFalse(kept.keySet().stream().anyMatch(k -> k.get(1).startsWith("SOLAR WATER")), "Remove rows are left alone");
    }

    @Test
    void keptLabelsSkipRowsWithoutLabelsAndMovedRows() {
        IssueTypeMapping relabelled = row("CRM", "BATTERY", "Other", null, null);
        relabelled.setKeep(true);
        relabelled.setNewTypeLabel("Battery");
        relabelled.setNewSubTypeLabel("Other");
        IssueTypeMapping removed = row("CRM", "SOLAR WATER PUMP", "Other", null, null);
        removed.setKeep(true);
        IssueTypeMapping moved = row("CRM", "BATTERY", "Old", "BATTERY", "Other");
        moved.setNewTypeLabel("Battery");
        moved.setNewSubTypeLabel("Other");

        Map<List<String>, List<String>> kept = labelsOfKeptCodes(List.of(relabelled, removed, moved));

        assertEquals(Map.of(List.of("CRM", "BATTERY", "Other"), List.of("Battery", "Other")), kept);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private static IssueTypeMapping row(String reporterType, String oldType, String oldSubType, String newType, String newSubType) {
        IssueTypeMapping m = new IssueTypeMapping();
        m.setReporterType(reporterType);
        m.setOldType(oldType);
        m.setOldSubType(oldSubType);
        m.setNewType(newType);
        m.setNewSubType(newSubType);
        return m;
    }
}
