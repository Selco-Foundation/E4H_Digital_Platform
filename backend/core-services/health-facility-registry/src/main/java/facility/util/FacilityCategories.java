package facility.util;

import java.util.Locale;

/**
 * Facility categories (MDMS {@code facility.FacilityCategory} codes) and the rules that depend on them.
 *
 * <p>Only {@code HEALTH} facilities have HFR / NIN IDs. Every other category (ANGANWADI,
 * RAITHA_SAMPARKA_KENDRA, ...) is identified by its PoC username, which also becomes the PoC's
 * HRMS username.
 */
public final class FacilityCategories {

    public static final String HEALTH = "HEALTH";
    public static final String ANGANWADI = "ANGANWADI";
    public static final String RAITHA_SAMPARKA_KENDRA = "RAITHA_SAMPARKA_KENDRA";

    private FacilityCategories() {
    }

    /** Trimmed, upper-cased category code; empty when not set. */
    public static String normalize(String category) {
        return category == null ? "" : category.trim().toUpperCase(Locale.ROOT);
    }

    public static boolean isHealth(String category) {
        return HEALTH.equals(normalize(category));
    }

    /**
     * Whether the facility is identified by its PoC username instead of HFR / NIN: any category
     * that is set and is not HEALTH. A facility without a category keeps the HFR / NIN path.
     */
    public static boolean usesPocUsername(String category) {
        String normalized = normalize(category);
        return !normalized.isEmpty() && !HEALTH.equals(normalized);
    }
}
