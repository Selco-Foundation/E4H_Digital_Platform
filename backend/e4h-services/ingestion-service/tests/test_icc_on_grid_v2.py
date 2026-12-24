"""AC_ON_GRID V2 form: BOM rows, SYSTEM FUNCTIONALITY PARAMETERS labels and outdated-form rejection."""
import json
import os

import pytest
from openpyxl import Workbook

from app.utils.icc_report_converter import (
    REQUIRED_MAP_COLUMNS,
    SECTION_TEMPLATE_HEADERS,
    TEMPLATE_BY_TYPE,
    TEMPLATE_DIR,
    ICCValidationError,
    convert_icc_report,
    extract_bom_entries,
    extract_section_rows,
    validate_bom_editable_fields_filled,
    validate_icc_report,
)

BOM_SECTION = "Bill Of Material"


def _bom_labels():
    with open(os.path.join(TEMPLATE_DIR, TEMPLATE_BY_TYPE["ac_on_grid"])) as f:
        template = json.load(f)
    rows = extract_section_rows(template, SECTION_TEMPLATE_HEADERS[BOM_SECTION])
    return [label for label, _ in extract_bom_entries(rows)]


def _workbook(bom_labels, fields=()):
    """A workbook whose BOM cells hold "<label> make"/"<label> capacity"/row number, plus
    (section, label, value) fields."""
    wb = Workbook()
    ws = wb.active
    ws.title = "ICC Report"
    ws_map = wb.create_sheet("Data_Ingestion_Map")
    ws_map.append(list(REQUIRED_MAP_COLUMNS))
    row = 0
    for label in bom_labels:
        row += 1
        for col, (role, value) in enumerate(
                (("Make", f"{label} make"), ("Capacity", f"{label} capacity"), ("Quantity", row)), start=1):
            ws.cell(row=row, column=col).value = value
            ws_map.append([BOM_SECTION, f"{label} - {role}", None, row, col, "Text"])
    for section, label, value in fields:
        row += 1
        ws.cell(row=row, column=1).value = value
        ws_map.append([section, label, None, row, 1, "Text"])
    return wb


def test_every_bom_row_reaches_its_own_key():
    wb = _workbook(_bom_labels())

    assert validate_icc_report(wb, "AC_ON_GRID_SINGLE_PHASE") == "ac_on_grid"
    output, _, unmatched = convert_icc_report(wb, "ac_on_grid")

    assert unmatched == []
    assert output["mms_make"] == "Module Mounting structure (MMS) make"
    assert output["solar_on_grid_pcu_inverter_make"] == "Solar On-Grid PCU/Inverter make"
    assert output["gi_strip_lightning_arrestor_make"] == "GI Strip for Lightning Arrestor make"
    assert output["lt_ht_panel_make"] == "LT/HT Panel make"
    assert output["net_meter_capacity"] == "Net Meter capacity"
    assert output["solar_battery_make"] == "Solar Battery make"
    assert output["solar_battery_qty"] == 2
    assert output["consumables_qty"] == 26


@pytest.mark.parametrize("change", [
    lambda labels: [labels[0], *labels[2:]],
    lambda labels: labels[:-1],
    lambda labels: [labels[1], labels[0], *labels[2:]],
])
def test_a_form_with_other_bom_rows_is_rejected(change):
    with pytest.raises(ICCValidationError, match="does not use the current form"):
        validate_icc_report(_workbook(change(_bom_labels())), "AC_ON_GRID_THREE_PHASE")


def test_fully_filled_bom_is_accepted():
    validate_bom_editable_fields_filled(_workbook(_bom_labels()), "ac_on_grid")


@pytest.mark.parametrize("component", ["Solar Module", "Solar Battery", "Solar On-Grid PCU/Inverter"])
@pytest.mark.parametrize("column, role", [(1, "Make"), (2, "Capacity"), (3, "Quantity")])
def test_module_battery_and_inverter_are_mandatory(component, column, role):
    labels = _bom_labels()
    wb = _workbook(labels)
    wb["ICC Report"].cell(row=labels.index(component) + 1, column=column).value = None
    with pytest.raises(ICCValidationError, match=f"1 {role} missing"):
        validate_bom_editable_fields_filled(wb, "ac_on_grid")


@pytest.mark.parametrize("section, label, value, key, expected", [
    ("PCU/Inverter & Charge Controller Details", "Ratings of each PCU/Inverter (kW)", 5, "ongrid_each_pcu_rating_kw", 5),
    ("PCU/Inverter & Charge Controller Details", "Total capacity of the PCU/Inverter (Phase)", "3",
     "ongrid_total_pcu_capacity_phase", "3"),
    ("1-Phase PCU/Inverter Parameters", "PCU/Inverter output voltage:", 230, "ongrid_1ph_load_voltage_mv", 230),
    ("3-Phase PCU/Inverter Parameters", "Inverter output current at full load: (Y phase & Neutral)", 7,
     "ongrid_3ph_y_phase_neutral_current_mv", 7),
    ("3-Phase PCU/Inverter Parameters", "PCU/Inverter output voltage: (B phase & Neutral):", 231,
     "ongrid_3ph_b_phase_neutral_mv", 231),
    ("3-Phase PCU/Inverter Parameters", "PCU/Inverter output voltage: (R & B phase)", 400,
     "ongrid_3ph_r_b_phase_voltage_mv", 400),
    ("Power Lines Polarity Check", "LT/HT Panel Main Grid (R-Y-B-N)", "Verified ✓",
     "ongrid_lt_ht_panel_main_grid_rybn_status", "Verified"),
    ("Earth-Down Conductor Continuity Test", "AC side: GIPB – Busbar (MET)", 0.4,
     "ongrid_continuity_acdb_busbar_mv", 0.4),
    ("Breaker Functionality Check", "GIPB MCB 4 Pole - OFF", 0, "ongrid_gipb_mcb_4_pole_off_voltage", 0),
    ("Orientation Checklist", "Additional remarks", "ok", "ongrid_orientation_additional_remarks", "ok"),
])
def test_v2_labels_reach_their_field_name(section, label, value, key, expected):
    output, fallback, _ = convert_icc_report(_workbook(_bom_labels(), [(section, label, value)]), "ac_on_grid")

    assert output[key] == expected
    assert fallback == []
