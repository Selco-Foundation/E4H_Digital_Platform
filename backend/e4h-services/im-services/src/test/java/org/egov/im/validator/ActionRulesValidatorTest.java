package org.egov.im.validator;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.im.web.models.Document;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Workflow;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The rules in src/main/resources/action-rules.json, applied by {@link ActionRulesValidator} (Q-11). */
class ActionRulesValidatorTest {

    private static final String TEXT_10 = "Inverter fuse blown";
    private static final Document PHOTO = doc("fs-1", "", "image/jpeg");
    private static final Document PDF = doc("fs-2", "", "PDF");

    private final ActionRulesValidator validator = new ActionRulesValidator(new ObjectMapper());

    @Test
    void aCompleteVendorResolvePasses() {
        assertDoesNotThrow(() -> validate("RESOLVE", "PENDINGRESOLUTION",
                Map.of("issueObserved", TEXT_10, "resolutionProvided", "Replaced the fuse"), null, List.of(PHOTO)));
    }

    @Test
    void vendorResolveReportsEveryProblemAtOnce() {
        Map<String, String> errors = errors("RESOLVE", "PENDINGRESOLUTION",
                Map.of("issueObserved", "          short   ", "resolutionProvided", "x".repeat(501)), null, List.of());

        assertTrue(errors.containsKey("IM_ISSUE_OBSERVED_TOO_SHORT"));
        assertTrue(errors.containsKey("IM_RESOLUTION_PROVIDED_TOO_LONG"));
        assertTrue(errors.containsKey("IM_FILES_REQUIRED"));
    }

    @Test
    void whitespaceOnlyTextIsMissing() {
        Map<String, String> errors = errors("RESOLVE", "PENDINGRESOLUTION",
                Map.of("issueObserved", "     ", "resolutionProvided", "Replaced the fuse"), null, List.of(PHOTO));

        assertEquals(List.of("IM_ISSUE_OBSERVED_REQUIRED"), List.copyOf(errors.keySet()));
    }

    @Test
    void theRuleIsChosenByTheStoredState() {
        // Tech PoC Resolve: only a 10-500 comment and a file; the vendor's fields are not asked for.
        assertDoesNotThrow(() -> validate("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC", Map.of(), TEXT_10, List.of(PHOTO)));
        assertTrue(errors("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC", Map.of(), "too short", List.of(PHOTO))
                .containsKey("IM_COMMENTS_TOO_SHORT"));
        // CRM Resolve: Resolved By from the MDMS list (active codes only), comment optional.
        assertDoesNotThrow(() -> validate("RESOLVE", "PENDINGFORASSIGNMENT", Map.of("resolvedBy", "RESOLVED_BY_SELCO_CRM"), null, List.of(PDF)));
        assertTrue(errors("RESOLVE", "PENDINGFORASSIGNMENT", Map.of("resolvedBy", "SOMEONE"), null, List.of(PDF))
                .containsKey("IM_RESOLVED_BY_INVALID"));
        assertTrue(errors("RESOLVE", "PENDINGFORASSIGNMENT", Map.of("resolvedBy", "RESOLVED_BY_RETIRED"), null, List.of(PDF))
                .containsKey("IM_RESOLVED_BY_INVALID"));
    }

    @Test
    void anActionWithoutARuleIsNotChecked() {
        assertDoesNotThrow(() -> validate("ASSIGN", "PENDINGFORASSIGNMENT", Map.of(), null, List.of()));
        assertDoesNotThrow(() -> validate("RESOLVE", "SOME_OTHER_STATE", Map.of(), null, List.of()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "-5", "1.5", "abc", " "})
    void costsMustBePositiveWholeRupees(String cost) {
        Map<String, String> errors = errors("SUBMIT_UPDATED_QUOTATION", "PENDING_UPDATED_QUOTATION",
                Map.of("componentCost", cost, "transportCost", 200), null, List.of(PDF));

        assertTrue(errors.containsKey("IM_COMPONENT_COST_INVALID") || errors.containsKey("IM_COMPONENT_COST_REQUIRED"), errors.toString());
        assertEquals(1, errors.size());
    }

    @Test
    void wholeRupeesAcceptNumbersAndDigits() {
        assertEquals(1200L, ActionRulesValidator.wholeRupees(1200));
        assertEquals(1200L, ActionRulesValidator.wholeRupees(" 1200 "));
        assertEquals(1200L, ActionRulesValidator.wholeRupees(1200.0));
        assertNull(ActionRulesValidator.wholeRupees(12.5));
        assertNull(ActionRulesValidator.wholeRupees("1e3"));
    }

    @Test
    void aQuotationMustBeAPdf() {
        Map<String, String> errors = errors("OOW_SPARE_PART", "PENDING_RESOLUTION_SPARE_PART_NEEDED",
                Map.of("componentCost", 500, "transportCost", 100), null, List.of(PHOTO));

        assertEquals(List.of("IM_FILE_TYPE_NOT_ALLOWED"), List.copyOf(errors.keySet()));
    }

    @Test
    void sparePartChangeNeedsTwoToThreePhotos() {
        Map<String, Object> fields = Map.of("issueObserved", TEXT_10, "sparePartToReplace", "Charge controller");

        assertTrue(errors("SPARE_PART_NEEDED", "PENDINGRESOLUTION", fields, null, List.of(PHOTO)).containsKey("IM_FILES_REQUIRED"));
        assertDoesNotThrow(() -> validate("SPARE_PART_NEEDED", "PENDINGRESOLUTION", fields, null,
                List.of(PHOTO, doc("fs-3", "", "image/png"))));
        assertTrue(errors("SPARE_PART_NEEDED", "PENDINGRESOLUTION", Map.of("issueObserved", TEXT_10, "sparePartToReplace", "Fan"),
                null, List.of(PHOTO, doc("fs-3", "", "image/png"))).containsKey("IM_SPARE_PART_TO_REPLACE_TOO_SHORT"));
    }

    @Test
    void aVideoAndItsHlsStreamCountAsOneFile() {
        List<Document> twoVideos = List.of(doc("fs-v1", "video1", "HLS"), doc("fs-v1o", "video1", "video/mp4"),
                doc("fs-v2", "video2", "HLS"), doc("fs-v2o", "video2", "video/mp4"));
        List<Document> threeVideos = new ArrayList<>(twoVideos);
        threeVideos.add(doc("fs-v3o", "video3", "video/mp4"));
        Map<String, Object> fields = Map.of("issueObserved", TEXT_10, "resolutionProvided", "Replaced the fuse");

        assertDoesNotThrow(() -> validate("RESOLVE", "PENDINGRESOLUTION", fields, null, twoVideos));
        assertTrue(errors("RESOLVE", "PENDINGRESOLUTION", fields, null, threeVideos).containsKey("IM_VIDEOS_TOO_MANY"));
    }

    @Test
    void aSubTypeIsRequiredOnceATypeIsChosen() {
        Map<String, Object> fields = new HashMap<>(Map.of("issueObserved", TEXT_10, "resolutionProvided", "Replaced the fuse"));
        fields.put("assessedIssue", Map.of("type", "Inverter"));

        assertTrue(errors("RESOLVE", "PENDINGRESOLUTION", fields, null, List.of(PHOTO)).containsKey("IM_ASSESSED_ISSUE_SUB_TYPE_REQUIRED"));
        fields.put("assessedIssue", Map.of("type", "Inverter", "subType", "Fuse"));
        assertDoesNotThrow(() -> validate("RESOLVE", "PENDINGRESOLUTION", fields, null, List.of(PHOTO)));
    }

    @Test
    void sendBacksNeedAComment() {
        assertTrue(errors("OOS_SEND_BACK", "OUT_OF_SCOPE", Map.of(), null, List.of()).containsKey("IM_COMMENTS_REQUIRED"));
        assertTrue(errors("OOW_SEND_BACK", "OUT_OF_WARRANTY_PENDING_TECH_POC", Map.of(), "x".repeat(501), List.of())
                .containsKey("IM_COMMENTS_TOO_LONG"));
        assertDoesNotThrow(() -> validate("OOW_SEND_BACK", "OUT_OF_WARRANTY_PENDING_TECH_POC", Map.of(), TEXT_10, List.of()));
    }

    @Test
    void techPocDeclineNeedsAReasonButNoFile() {
        assertTrue(errors("DECLINE", "RMS_DEVICE_PENDING_TECH_POC", Map.of(), null, List.of()).containsKey("IM_COMMENTS_REQUIRED"));
        assertDoesNotThrow(() -> validate("DECLINE", "RMS_DEVICE_PENDING_TECH_POC", Map.of(), TEXT_10, List.of()));
    }

    /** Incident.ResolvedBy as MDMS returns it, with one inactive row. */
    private static final Object MDMS = Map.of("MdmsRes", Map.of("Incident", Map.of("ResolvedBy", List.of(
            Map.of("code", "RESOLVED_BY_SELCO_TECHNICIAN", "active", true),
            Map.of("code", "RESOLVED_BY_SELCO_CRM", "active", true),
            Map.of("code", "RESOLVED_BY_RETIRED", "active", false)))));

    @Test
    void resolvedByIsRefusedWhenTheMasterIsMissing() {
        CustomException e = assertThrows(CustomException.class, () -> validator.validate(IncidentRequest.builder()
                .incident(Incident.builder().incidentId("IM-1").build())
                .workflow(Workflow.builder().action("RESOLVE").additionalDetail(Map.of("resolvedBy", "RESOLVED_BY_SELCO_CRM"))
                        .verificationDocuments(List.of(PDF)).build())
                .build(), "PENDINGFORASSIGNMENT", Map.of("MdmsRes", Map.of())));
        assertTrue(e.getErrors().containsKey("IM_RESOLVED_BY_INVALID"));
    }

    private void validate(String action, String state, Map<String, Object> fields, String comments, List<Document> docs) {
        validator.validate(IncidentRequest.builder()
                .incident(Incident.builder().incidentId("IM-1").build())
                .workflow(Workflow.builder().action(action).comments(comments).additionalDetail(fields)
                        .verificationDocuments(docs).build())
                .build(), state, MDMS);
    }

    private Map<String, String> errors(String action, String state, Map<String, Object> fields, String comments, List<Document> docs) {
        CustomException e = assertThrows(CustomException.class, () -> validate(action, state, fields, comments, docs));
        return e.getErrors();
    }

    private static Document doc(String fileStoreId, String documentUid, String documentType) {
        return Document.builder().fileStoreId(fileStoreId).documentUid(documentUid).documentType(documentType).build();
    }
}
