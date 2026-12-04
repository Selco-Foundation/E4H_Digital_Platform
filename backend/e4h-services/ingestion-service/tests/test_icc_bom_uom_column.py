from app.utils.icc_report_converter import extract_bom_entries


def _header(*names):
    return [{"text": n, "style": "tableHeader"} for n in names]


def test_bom_entries_without_uom_column():
    rows = [
        _header("Sl. No.", "Product", "Make", "Capacity", "Quantity"),
        ["1", "Solar Module", "{{ solar_module_make }}", "{{ solar_module_capacity }}", "{{ solar_module_qty }}"],
    ]
    assert extract_bom_entries(rows) == [
        ("Solar Module", [["solar_module_make"], ["solar_module_capacity"], ["solar_module_qty"]]),
    ]


def test_uom_column_is_left_out_so_quantity_keeps_its_position():
    rows = [
        _header("Sl. No.", "Product", "Make", "Capacity", "UoM", "Quantity", "Remarks"),
        ["1", "LED Bulb", "{{ led_make }}", "{{ led_capacity }}", "{{ led_uom_nos }}", "{{ led_qty }}", "{{ led_remarks }}"],
        ["2", "Cable", "{{ cable_make }}", "{{ cable_capacity }}", "Mtrs", "{{ cable_qty }}", "{{ cable_remarks }}"],
    ]
    assert extract_bom_entries(rows) == [
        ("LED Bulb", [["led_make"], ["led_capacity"], ["led_qty"], ["led_remarks"]]),
        ("Cable", [["cable_make"], ["cable_capacity"], ["cable_qty"], ["cable_remarks"]]),
    ]


def test_each_table_header_sets_its_own_uom_column():
    rows = [
        _header("Sl. No.", "Product", "Make", "Capacity", "UoM", "Quantity"),
        ["1", "Solar Module", "{{ a_make }}", "{{ a_capacity }}", "{{ a_uom_nos }}", "{{ a_qty }}"],
        _header("Sl. No.", "Product", "Make", "Capacity", "Qty"),
        ["2", "Fire Extinguisher", "{{ b_make }}", "{{ b_capacity }}", "{{ b_qty }}"],
    ]
    assert extract_bom_entries(rows) == [
        ("Solar Module", [["a_make"], ["a_capacity"], ["a_qty"]]),
        ("Fire Extinguisher", [["b_make"], ["b_capacity"], ["b_qty"]]),
    ]
