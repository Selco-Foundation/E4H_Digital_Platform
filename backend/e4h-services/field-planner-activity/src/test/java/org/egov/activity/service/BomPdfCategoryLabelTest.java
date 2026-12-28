package org.egov.activity.service;

import org.egov.activity.web.models.Facility;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

/** The BOM report's facility heading and type: non-health categories are named, the rest are health facilities. */
class BomPdfCategoryLabelTest {

    private static Facility facility(String category) {
        Facility facility = new Facility();
        facility.setFacilityCategory(category);
        return facility;
    }

    @Test
    void nonHealthCategoriesAreLabelled() {
        assertEquals("Anganwadi", BomPdfService.nonHealthCategoryLabel(facility("ANGANWADI")));
        assertEquals("Raitha Samparka Kendra", BomPdfService.nonHealthCategoryLabel(facility("RAITHA_SAMPARKA_KENDRA")));
        assertEquals("Raitha Samparka Kendra", BomPdfService.nonHealthCategoryLabel(facility(" raitha_samparka_kendra ")));
    }

    @Test
    void healthAndMissingCategoryAreHealthFacilities() {
        assertNull(BomPdfService.nonHealthCategoryLabel(facility("HEALTH")));
        assertNull(BomPdfService.nonHealthCategoryLabel(facility(null)));
        assertNull(BomPdfService.nonHealthCategoryLabel(null));
    }
}
