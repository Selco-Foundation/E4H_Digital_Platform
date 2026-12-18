package db.migration.main;

import com.fasterxml.jackson.databind.ObjectMapper;
import db.migration.main.V20261218120000__migrate_ticket_issue_types_by_reporter_type.IssueTypeMapping;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static db.migration.main.V20261218120000__migrate_ticket_issue_types_by_reporter_type.labelsByTarget;
import static db.migration.main.V20261218120000__migrate_ticket_issue_types_by_reporter_type.loadMappings;
import static db.migration.main.V20261218120000__migrate_ticket_issue_types_by_reporter_type.validate;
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
