package org.egov.activity.service;

import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.BomPdfDocument;
import org.egov.activity.web.models.InstallationImageMaster;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * An optional installation image (Outdoor Light, RMS site photo, Lightning Arrestor) switched off
 * through its ICC Yes/No toggle prints "N/A" under its heading in the BOM report.
 */
class InstallationImageNotApplicableTest {

    private static final String OUTDOOR_LIGHT_KEY = "images_outdoor_light_applicable";

    private static InstallationImageMaster image(String code, String description) {
        return InstallationImageMaster.builder()
                .code(code)
                .description(description)
                .build();
    }

    private static Map<String, Object> upload(String code, String fileStoreId) {
        Map<String, Object> document = new HashMap<>();
        document.put("documentType", "INSTALLATION_IMAGE-" + code);
        document.put("fileStoreId", fileStoreId);
        return document;
    }

    private static final List<InstallationImageMaster> IMAGES = List.of(
            image("1", "Clear image of solar panels"),
            image("38", "Clear image of Outdoor Light"));

    private static final List<Map<String, Object>> UPLOADS = List.of(
            upload("1", "panel-file"), upload("38", "outdoor-file"));

    @Test
    @DisplayName("toggle No: no image and N/A under the heading, even if a photo was uploaded")
    void skippedImageIsNotApplicable() {
        List<BomPdfDocument> documents = BomService.groupInstallationImages(
                IMAGES, UPLOADS, Map.of(OUTDOOR_LIGHT_KEY, "No"));

        BomPdfDocument outdoorLight = documents.get(1);
        assertEquals("INSTALLATION_IMAGE-2", outdoorLight.getDocumentType());
        assertEquals("Clear image of Outdoor Light", outdoorLight.getDocumentName());
        assertTrue(outdoorLight.getFileStoreIds().isEmpty());
        assertEquals("N/A", outdoorLight.getNaText());

        BomPdfDocument panels = documents.get(0);
        assertEquals(List.of("panel-file"), panels.getFileStoreIds());
        assertEquals(" ", panels.getNaText());
    }

    @Test
    @DisplayName("toggle Yes, blank or missing: the image is rendered as before")
    void applicableImageKeepsItsPhoto() {
        for (Map<String, Object> bomData : List.<Map<String, Object>>of(
                Map.of(OUTDOOR_LIGHT_KEY, "Yes"), Map.of(OUTDOOR_LIGHT_KEY, ""), Map.of())) {
            BomPdfDocument outdoorLight = BomService.groupInstallationImages(IMAGES, UPLOADS, bomData).get(1);

            assertEquals(List.of("outdoor-file"), outdoorLight.getFileStoreIds());
            assertEquals(" ", outdoorLight.getNaText());
        }
    }

    @Test
    @DisplayName("Lightning Arrestor (15) and RMS site photo (39) follow their own toggle")
    void lightningArrestorAndRmsToggles() {
        List<InstallationImageMaster> images = List.of(
                image("15", "Clear image of Lightning Arrestor"),
                image("39", "RMS Site Photo with Geotagging"));

        List<BomPdfDocument> documents = BomService.groupInstallationImages(images, List.of(),
                Map.of("images_lightning_arrestor_applicable", "No", "images_rms_applicable", "Yes"));

        assertEquals("N/A", documents.get(0).getNaText());
        assertEquals(" ", documents.get(1).getNaText());
    }

    @Test
    @DisplayName("the toggle value is matched case and whitespace insensitively")
    void toggleIsMatchedLoosely() {
        BomPdfDocument outdoorLight = BomService.groupInstallationImages(
                IMAGES, UPLOADS, Map.of(OUTDOOR_LIGHT_KEY, " no ")).get(1);

        assertEquals("N/A", outdoorLight.getNaText());
    }

    @Test
    @DisplayName("a toggle missing from bom.data is taken from the activity facility ICC template")
    void missingToggleComesFromIccTemplate() {
        ActivityFacility activityFacility = ActivityFacility.builder()
                .additionalDetails(Map.of("bom", Map.of(
                        OUTDOOR_LIGHT_KEY, "No",
                        "images_rms_applicable", "No",
                        "images_lightning_arrestor_applicable", "No",
                        "bom_rms_applicable", "No",
                        "solar_module_make", "Vikram")))
                .build();
        Map<String, Object> data = new HashMap<>();
        data.put("images_rms_applicable", "Yes");

        BomPdfService.addMissingImageToggles(data, activityFacility);

        assertEquals("No", data.get(OUTDOOR_LIGHT_KEY));
        assertEquals("No", data.get("images_lightning_arrestor_applicable"));
        assertEquals("Yes", data.get("images_rms_applicable"), "a value already in bom.data wins");
        assertFalse(data.containsKey("bom_rms_applicable"), "BOM section toggles are not copied");
        assertFalse(data.containsKey("solar_module_make"), "only the image toggles are copied");
    }

    @Test
    @DisplayName("no ICC template on the activity facility: nothing is added")
    void noIccTemplate() {
        Map<String, Object> data = new HashMap<>();

        BomPdfService.addMissingImageToggles(data, ActivityFacility.builder().build());

        assertTrue(data.isEmpty());
    }
}
