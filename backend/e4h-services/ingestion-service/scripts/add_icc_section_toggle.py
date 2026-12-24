#!/usr/bin/env python3
"""Add the per-section "Include this section" Yes/No toggle to ICC report workbooks.

One toggle per BOM section (the sections listed in
app/utils/icc_report_converter.py#SECTION_VISIBILITY_KEYS). The toggle drives whether the
mobile app shows that section; it never changes what the PDF prints.

The toggle is placed on the section's own title row, which is merged across the full sheet
width (A..W). That merge is split into a title part (A..T) and a toggle part (U..W) instead of
a new row being inserted, because every "Cell Address" / "Row No." in the Data_Ingestion_Map
sheet is absolute: inserting a row would shift - and so invalidate - every mapping below it.

A matching Data_Ingestion_Map row is added at the top of each section's block so the converter
picks the cell up.

Idempotent: re-running on an already-patched workbook changes nothing (it does not reset a
toggle the user has switched to No).

Usage:
    python scripts/add_icc_section_toggle.py --out-dir <dir> <workbook.xlsx> [...]
    python scripts/add_icc_section_toggle.py --in-place <workbook.xlsx> [...]

Note: openpyxl rewrites the whole file. These workbooks hold no images, charts or conditional
formatting (only styles, merges and sheet protection, all of which round-trip), but the Office
`customXml` parts are dropped. Check a patched copy in Excel before distributing it.
"""
import argparse
import os
import sys
from copy import copy

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Protection
from openpyxl.worksheet.datavalidation import DataValidation

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.utils.icc_report_converter import (  # noqa: E402
    DATA_SHEET,
    MAP_SHEET,
    SECTION_VISIBILITY_KEYS,
    SECTION_VISIBILITY_LABEL,
    SECTION_VISIBILITY_NO,
    SECTION_VISIBILITY_YES,
    normalize_label,
)

# Columns the toggle occupies at the right end of the title row, taken from the title merge's
# own width so this keeps working if a future ICC revision is not 23 columns wide.
TOGGLE_WIDTH = 3

EXPECTED_INPUT_TYPE = "Option (Yes/No)"
MAP_HEADER_SECTION = "Section"
MAP_HEADER_LABEL = "Field Label"


def find_title_row(ws, section, first_data_row):
    """Row of the section's merged full-width title band, searched upwards from its first
    mapped data row. Matched on the title text itself rather than on an offset, because the
    number of table-header rows between title and data differs per section."""
    target = normalize_label(section)
    for row in range(first_data_row - 1, 0, -1):
        value = ws.cell(row=row, column=1).value
        if value and normalize_label(value) == target:
            return row
    return None


def title_band(ws, title_row):
    """The title row's merged band as (its merges, last column it reaches).

    Reading the band's width from the sheet rather than assuming 23 columns keeps this working
    on a future ICC revision, and lets split_title_merge() recognise a row it has already split
    (then the band is two merges: title + toggle).
    """
    merges = sorted(
        (m for m in ws.merged_cells.ranges if m.min_row == title_row and m.max_row == title_row),
        key=lambda m: m.min_col,
    )
    if not merges or merges[0].min_col != 1:
        raise SystemExit(f"row {title_row}: expected a merged title band starting at column A")

    band_end = merges[0].max_col
    for merge in merges[1:]:
        if merge.min_col != band_end + 1:
            break
        band_end = merge.max_col
    return merges, band_end


def split_title_merge(ws, title_row):
    """Splits the title row's full-width merge into title + toggle, and returns the toggle's
    first column. A row an earlier run already split is left alone."""
    merges, band_end = title_band(ws, title_row)
    if band_end <= TOGGLE_WIDTH + 1:
        raise SystemExit(f"row {title_row}: title band is too narrow to carry a toggle")

    toggle_first_col = band_end - TOGGLE_WIDTH + 1
    if any(m.min_col == toggle_first_col and m.max_col == band_end for m in merges):
        return toggle_first_col

    title_merge = merges[0]
    if title_merge.max_col != band_end:
        raise SystemExit(
            f"row {title_row}: unexpected title band layout - A..{title_merge.max_col} then more "
            f"merges up to {band_end}; expected one merge across the whole band"
        )

    source_style = copy(ws.cell(row=title_row, column=1)._style)
    ws.unmerge_cells(start_row=title_row, start_column=1, end_row=title_row, end_column=band_end)
    ws.merge_cells(start_row=title_row, start_column=1, end_row=title_row,
                   end_column=toggle_first_col - 1)
    ws.merge_cells(start_row=title_row, start_column=toggle_first_col, end_row=title_row,
                   end_column=band_end)

    # Carry the title band's fill/border/font across the toggle part so the section header
    # still reads as one band.
    for col in range(toggle_first_col, band_end + 1):
        ws.cell(row=title_row, column=col)._style = copy(source_style)
    return toggle_first_col


def set_toggle_cell(ws, title_row, toggle_first_col, validation):
    cell = ws.cell(row=title_row, column=toggle_first_col)
    if cell.value is None or str(cell.value).strip() == "":
        cell.value = SECTION_VISIBILITY_YES
    cell.alignment = Alignment(horizontal="center", vertical="center")
    # The sheet is protected; the toggle has to be one of the few cells the filler can edit.
    cell.protection = Protection(locked=False)
    validation.add(cell)
    return cell.coordinate


def map_rows_by_section(ws_map):
    """Per section: (first map row, Row No. of its first non-toggle entry, its labels).

    The toggle's own map row is excluded from the "first data row" because it points at the
    title row itself - including it would make find_title_row() start its upward search below
    the title on an already-patched workbook, i.e. break re-runs.
    """
    header = [str(c.value).strip() if c.value is not None else "" for c in ws_map[1]]
    section_col = header.index(MAP_HEADER_SECTION) + 1
    label_col = header.index(MAP_HEADER_LABEL) + 1
    toggle_label = normalize_label(SECTION_VISIBILITY_LABEL)

    by_section = {}
    for row in range(2, ws_map.max_row + 1):
        section = ws_map.cell(row=row, column=section_col).value
        if not section:
            continue
        label = normalize_label(ws_map.cell(row=row, column=label_col).value or "")
        entry = by_section.setdefault(section, {"map_row": row, "data_row": None, "labels": set()})
        entry["labels"].add(label)
        if entry["data_row"] is None and label != toggle_label:
            entry["data_row"] = ws_map.cell(row=row, column=4).value
    return by_section


def add_map_row(ws_map, at_row, section, coordinate, title_row, toggle_first_col):
    ws_map.insert_rows(at_row)
    # Row No. / Column No. are numeric in the existing map rows, and the converter feeds them
    # straight to Worksheet.cell(), which rejects strings.
    values = [section, SECTION_VISIBILITY_LABEL, coordinate, title_row,
              toggle_first_col, EXPECTED_INPUT_TYPE]
    for offset, value in enumerate(values, start=1):
        ws_map.cell(row=at_row, column=offset).value = value


def patch_workbook(path, out_path):
    wb = load_workbook(path)
    for sheet in (DATA_SHEET, MAP_SHEET):
        if sheet not in wb.sheetnames:
            raise SystemExit(f"{path}: missing sheet '{sheet}'")
    ws, ws_map = wb[DATA_SHEET], wb[MAP_SHEET]

    by_section = map_rows_by_section(ws_map)
    toggle_label = normalize_label(SECTION_VISIBILITY_LABEL)

    # Reuse the dropdown an earlier run left behind instead of stacking a second identical
    # <dataValidation> on the same cells.
    formula = f'"{SECTION_VISIBILITY_YES},{SECTION_VISIBILITY_NO}"'
    validation = next(
        (dv for dv in ws.data_validations.dataValidation
         if dv.type == "list" and dv.formula1 == formula),
        None,
    )
    if validation is None:
        validation = DataValidation(type="list", formula1=formula, allow_blank=False)
        validation.errorTitle = "Include this section"
        validation.error = "Choose Yes or No."
        validation.promptTitle = "Include this section"
        validation.prompt = ("Yes shows this section in the mobile app. No hides it and leaves "
                             "its rows blank.")
        ws.add_data_validation(validation)

    planned = []  # (map_row_to_insert_at, section, coordinate, title_row, toggle_first_col)
    for section in SECTION_VISIBILITY_KEYS:
        entry = by_section.get(section)
        if entry is None or entry["data_row"] is None:
            continue  # this system type has no such section

        first_map_row = entry["map_row"]
        title_row = find_title_row(ws, section, int(entry["data_row"]))
        if title_row is None:
            raise SystemExit(f"{path}: no title row found for section '{section}'")

        toggle_first_col = split_title_merge(ws, title_row)
        coordinate = set_toggle_cell(ws, title_row, toggle_first_col, validation)

        if toggle_label in entry["labels"]:
            print(f"  {section}: toggle at {coordinate} (map row already present)")
            continue
        planned.append((first_map_row, section, coordinate, title_row, toggle_first_col))
        print(f"  {section}: toggle at {coordinate} -> {SECTION_VISIBILITY_KEYS[section]}")

    # Descending, so each insert leaves the rows of the sections above it untouched.
    for first_map_row, section, coordinate, title_row, toggle_first_col in sorted(
            planned, key=lambda item: item[0], reverse=True):
        add_map_row(ws_map, first_map_row, section, coordinate, title_row, toggle_first_col)

    wb.save(out_path)


def main():
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("workbooks", nargs="+")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--out-dir", help="write patched copies here (originals untouched)")
    group.add_argument("--in-place", action="store_true", help="overwrite the workbooks")
    args = parser.parse_args()

    if args.out_dir:
        os.makedirs(args.out_dir, exist_ok=True)

    for path in args.workbooks:
        out_path = path if args.in_place else os.path.join(args.out_dir, os.path.basename(path))
        print(os.path.basename(path))
        patch_workbook(path, out_path)
        print(f"  -> {out_path}")


if __name__ == "__main__":
    main()
