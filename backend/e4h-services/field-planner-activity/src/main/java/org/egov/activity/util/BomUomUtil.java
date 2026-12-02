package org.egov.activity.util;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

/**
 * Units of measure for the BOM report's UoM column, following the ICC report's rule: a count unit
 * is singular when the quantity is exactly 1 and plural otherwise ("No" / "Nos", "Pack" / "Packs").
 * <p>
 * Fixed units (Mtrs, Set, Kg) are written in the report templates themselves. The count units depend
 * on the quantity, so for every {@code <prefix>_qty} key this adds {@code <prefix>_uom_nos} and
 * {@code <prefix>_uom_packs}; each template row reads the one that matches its item.
 */
public final class BomUomUtil {

    public static final String QTY_SUFFIX = "_qty";
    public static final String UOM_NOS_SUFFIX = "_uom_nos";
    public static final String UOM_PACKS_SUFFIX = "_uom_packs";

    private BomUomUtil() {
    }

    public static Map<String, String> countUnits(Map<String, Object> bomData) {
        Map<String, String> units = new HashMap<>();
        bomData.forEach((key, value) -> {
            if (key == null || !key.endsWith(QTY_SUFFIX)) {
                return;
            }
            String prefix = key.substring(0, key.length() - QTY_SUFFIX.length());
            boolean one = isOne(value);
            units.put(prefix + UOM_NOS_SUFFIX, one ? "No" : "Nos");
            units.put(prefix + UOM_PACKS_SUFFIX, one ? "Pack" : "Packs");
        });
        return units;
    }

    /** True only for a quantity equal to 1 (1, 1.0, "1", " 1.00 "); blank or unparseable counts as plural. */
    static boolean isOne(Object quantity) {
        if (quantity == null) {
            return false;
        }
        String text = String.valueOf(quantity).trim();
        if (text.isEmpty()) {
            return false;
        }
        try {
            return new BigDecimal(text).compareTo(BigDecimal.ONE) == 0;
        } catch (NumberFormatException e) {
            return false;
        }
    }
}
