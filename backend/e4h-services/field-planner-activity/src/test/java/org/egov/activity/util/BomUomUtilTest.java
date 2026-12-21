package org.egov.activity.util;

import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class BomUomUtilTest {

    @Test
    void singularOnlyForAQuantityOfOne() {
        Map<String, Object> data = new HashMap<>();
        data.put("solar_module_qty", "1");
        data.put("screw_1_qty", 4);
        Map<String, String> units = BomUomUtil.countUnits(data);

        assertEquals("No", units.get("solar_module_uom_nos"));
        assertEquals("Pack", units.get("solar_module_uom_packs"));
        assertEquals("Nos", units.get("screw_1_uom_nos"));
        assertEquals("Packs", units.get("screw_1_uom_packs"));
    }

    @Test
    void blankOrTextQuantityIsPlural() {
        Map<String, Object> data = new HashMap<>();
        data.put("fan_qty", null);
        data.put("tape_qty", " ");
        data.put("lug_qty", "NA");
        Map<String, String> units = BomUomUtil.countUnits(data);

        assertEquals("Nos", units.get("fan_uom_nos"));
        assertEquals("Nos", units.get("tape_uom_nos"));
        assertEquals("Packs", units.get("lug_uom_packs"));
    }

    @Test
    void ignoresKeysThatAreNotQuantities() {
        Map<String, Object> data = new HashMap<>();
        data.put("solar_module_make", "Exide");
        assertTrue(BomUomUtil.countUnits(data).isEmpty());
    }

    @Test
    void numericFormsOfOne() {
        assertTrue(BomUomUtil.isOne(1));
        assertTrue(BomUomUtil.isOne(1.0));
        assertTrue(BomUomUtil.isOne(" 1.00 "));
        assertFalse(BomUomUtil.isOne(2));
        assertFalse(BomUomUtil.isOne("0.5"));
    }
}
