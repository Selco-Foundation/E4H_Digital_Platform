from app.utils.icc_report_converter import (
    SECTION_VISIBILITY_KEYS,
    SECTION_VISIBILITY_LABEL,
    normalize_section_visibility,
    pop_section_visibility,
)


class _FakeSheet:
    """Minimal stand-in for an openpyxl worksheet: only .cell(row=, column=).value is used."""

    def __init__(self, values):
        self._values = values

    def cell(self, row, column):
        return type("Cell", (), {"value": self._values.get((row, column))})()


def _instance(label, cell, section="Bill Of Material (For Solar System)"):
    return {"section": section, "label": label, "cells": [cell]}


def test_blank_and_missing_toggle_default_to_yes():
    assert normalize_section_visibility(None) == "Yes"
    assert normalize_section_visibility("") == "Yes"
    assert normalize_section_visibility("   ") == "Yes"


def test_only_an_explicit_no_hides_the_section():
    assert normalize_section_visibility("No") == "No"
    assert normalize_section_visibility("no") == "No"
    assert normalize_section_visibility(" NO ") == "No"
    assert normalize_section_visibility("Yes") == "Yes"
    assert normalize_section_visibility("anything else") == "Yes"


def test_pop_section_visibility_removes_the_toggle_row_from_the_bom_rows():
    sheet = _FakeSheet({(13, 21): "No", (15, 14): "Vikram"})
    instances = [
        _instance(SECTION_VISIBILITY_LABEL, (13, 21)),
        _instance("Solar Module", (15, 14)),
    ]

    bom_rows, visibility = pop_section_visibility(sheet, instances)

    assert visibility == "No"
    assert [row["label"] for row in bom_rows] == ["Solar Module"]


def test_pop_section_visibility_on_a_workbook_without_the_toggle():
    sheet = _FakeSheet({(15, 14): "Vikram"})
    instances = [_instance("Solar Module", (15, 14))]

    bom_rows, visibility = pop_section_visibility(sheet, instances)

    assert visibility == "Yes"
    assert bom_rows == instances


def test_toggle_label_is_matched_case_and_whitespace_insensitively():
    sheet = _FakeSheet({(13, 21): "No"})
    instances = [_instance("  include   THIS Section ", (13, 21))]

    bom_rows, visibility = pop_section_visibility(sheet, instances)

    assert visibility == "No"
    assert bom_rows == []


def test_every_bom_section_name_maps_to_a_jsonpath_safe_key():
    for section, key in SECTION_VISIBILITY_KEYS.items():
        assert key.isidentifier(), f"{section} -> {key} would need JSONPath bracket notation"


def _images_workbook(toggles):
    """ICC workbook holding only "Images" rows: one image row, then each (label, row, value) toggle."""
    import openpyxl

    from app.utils.icc_report_converter import DATA_SHEET, MAP_SHEET

    wb = openpyxl.Workbook()
    data = wb.active
    data.title = DATA_SHEET
    mapping = wb.create_sheet(MAP_SHEET)
    mapping.append(["Section", "Field Label", "Cell Address", "Row No.", "Column No.", "Expected Input Type"])
    mapping.append(["Images", "Clear image of Outdoor Light", "Q233", 233, 17, "Selection"])
    data["Q233"] = "Taken"
    for label, row, value in toggles:
        mapping.append(["Images", label, f"W{row}", row, 23, "Option (Yes/No)"])
        data.cell(row=row, column=23, value=value)
    return wb


def test_image_group_toggles_are_stored_under_their_fixed_keys():
    from app.utils.icc_report_converter import convert_icc_report

    wb = _images_workbook([
        ("Outdoor light images to be captured", 231, "No"),
        ("RMS Site Photo", 235, "Yes"),
        ("Lightning Arrestor images to be captured", 239, None),
    ])

    output, _, _ = convert_icc_report(wb, "ac_off")

    assert output["images_outdoor_light_applicable"] == "No"
    assert output["images_rms_applicable"] == "Yes"
    assert output["images_lightning_arrestor_applicable"] == "Yes"
    # the image rows themselves keep their slugified key
    assert output["images_clear_image_of_outdoor_light"] == "Taken"
    assert not any(key.endswith("_to_be_captured") or key == "images_rms_site_photo" for key in output)


def test_every_image_group_toggle_maps_to_a_jsonpath_safe_key():
    from app.utils.icc_report_converter import IMAGE_SECTION_VISIBILITY_KEYS

    for label, key in IMAGE_SECTION_VISIBILITY_KEYS.items():
        assert key.isidentifier(), f"{label} -> {key} would need JSONPath bracket notation"
