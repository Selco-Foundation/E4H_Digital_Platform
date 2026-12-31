package facility.util;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FacilityCategoriesTest {

    @Test
    void nonHealthCategoriesUsePocUsername() {
        assertTrue(FacilityCategories.usesPocUsername("ANGANWADI"));
        assertTrue(FacilityCategories.usesPocUsername("RAITHA_SAMPARKA_KENDRA"));
        assertTrue(FacilityCategories.usesPocUsername(" raitha_samparka_kendra "));
    }

    @Test
    void healthAndMissingCategoryKeepHfrNin() {
        assertFalse(FacilityCategories.usesPocUsername("HEALTH"));
        assertFalse(FacilityCategories.usesPocUsername("health"));
        assertFalse(FacilityCategories.usesPocUsername(null));
        assertFalse(FacilityCategories.usesPocUsername("  "));
    }

    @Test
    void normalizeTrimsAndUpperCases() {
        assertEquals("RAITHA_SAMPARKA_KENDRA", FacilityCategories.normalize(" Raitha_Samparka_Kendra "));
        assertEquals("", FacilityCategories.normalize(null));
        assertTrue(FacilityCategories.isHealth(" Health "));
    }
}
