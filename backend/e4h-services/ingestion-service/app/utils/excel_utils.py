import re
from typing import Dict, List, Union, Any, Optional, Tuple

import numpy as np
import pandas as pd

from app.utils.facility_validator import (
    ERR_HFR_OR_NIN_REQUIRED_WHEN_HEALTH,
    ERR_POC_USERNAME_REQUIRED_WHEN_NOT_HEALTH,
)
from openpyxl import load_workbook
from openpyxl.comments import Comment
from openpyxl.styles import Protection, Alignment, PatternFill
from openpyxl.utils import get_column_letter, quote_sheetname
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation

from app.core.logging import AppLogger

logger = AppLogger().get_logger()

FACILITY_IDENTIFIER_COLUMNS: Tuple[str, ...] = ("HFR ID", "NIN ID", "PoC Username")


def _cast_whole_float_column_to_int(df: pd.DataFrame, col: str) -> None:
    series = df[col]
    non_null = series.dropna()
    if non_null.empty:
        return
    if not np.all(np.equal(np.mod(non_null.to_numpy(), 1), 0)):
        return
    if series.isna().any():
        df[col] = series.astype("Int64")
    else:
        df[col] = series.astype("int64")


def _normalize_forced_integer_column(df: pd.DataFrame, col: str) -> None:
    """Normalize a column so numeric values are stored as integers without decimals."""
    original = df[col]
    numeric = pd.to_numeric(original, errors="coerce")
    original_as_str = original.astype(str).str.strip()
    non_empty_mask = original.notna() & original_as_str.ne("")

    if non_empty_mask.any() and numeric[non_empty_mask].notna().all():
        df[col] = np.trunc(numeric).astype("Int64")
        return

    numeric_like_mask = numeric.notna()
    if numeric_like_mask.any():
        df.loc[numeric_like_mask, col] = np.trunc(numeric[numeric_like_mask]).astype("int64")


def normalize_excel_integer_columns(
    df: pd.DataFrame,
    *,
    force_columns: Optional[Tuple[str, ...]] = None,
    convert_all_whole_float64: bool = True,
) -> pd.DataFrame:
    """
    Normalize Excel-loaded numeric columns to integers without decimals.

    - convert_all_whole_float64: convert any float64 column whose non-null values are whole numbers.
    - force_columns: always normalize these columns (e.g. HFR ID, NIN ID, PoC Username), including
      object-typed cells that look numeric.
    """
    forced = set(force_columns or ())

    if convert_all_whole_float64:
        for col in df.select_dtypes(include=["float64"]).columns:
            if col not in forced:
                _cast_whole_float_column_to_int(df, col)

    for col in force_columns or ():
        if col in df.columns:
            _normalize_forced_integer_column(df, col)

    return df


def _clean_text_cell(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    text = value.replace("\xa0", " ").strip()
    return text if text else None


def clean_excel_text_cells(df: pd.DataFrame) -> pd.DataFrame:
    """
    Normalize text cells read from Excel: non-breaking spaces (common when data is pasted from
    web pages / PDFs) become regular spaces, values are stripped, and whitespace-only cells become
    empty (None) so they are treated as blank instead of being sent downstream as " ".
    """
    for col in df.columns:
        series = df[col]
        if pd.api.types.is_numeric_dtype(series) or pd.api.types.is_bool_dtype(series):
            continue
        df[col] = series.astype(object).map(_clean_text_cell)
    return df


def to_excel_cell_value(value: Any) -> Any:
    """Convert pandas/numpy scalars to values openpyxl can write (pd.NA -> None)."""
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, np.generic):
        if isinstance(value, np.floating):
            if np.isnan(value):
                return None
            if float(value).is_integer():
                return int(value)
            return float(value)
        return value.item()
    return value


def prepare_dataframe_for_excel_export(df: pd.DataFrame) -> pd.DataFrame:
    """Return a copy safe for openpyxl / dataframe_to_rows (no pd.NA)."""
    return df.apply(lambda col: col.map(to_excel_cell_value))


"""
    Add dropdowns to Excel using hidden sheets for maximum compatibility.

    How it works:
    1. Creates a hidden sheet named "_DropdownValues" to store dropdown options
    2. Each dropdown references its values via a range formula (e.g., '_DropdownValues'!$A$1:$A$5)
    3. Uses standard Excel data validation with type="list" which automatically shows dropdown arrows

    Args:
        file_path: Path to the Excel file
        sheet_name: Name of the sheet to add dropdowns to
        dropdowns: Dictionary mapping column headers to list of dropdown options
        allow_blank_map: Optional dictionary mapping column headers to allow_blank boolean
        max_extra_rows: Maximum number of extra rows to apply validation to
"""
def add_dropdowns_to_excel(
        file_path: str,
        sheet_name: str,
        dropdowns: Dict[str, List[str]],
        allow_blank_map: Optional[Dict[str, bool]] = None,
        max_extra_rows: int = 1000,
        first_row_by_header: Optional[Dict[str, int]] = None,
):
    """`first_row_by_header` starts a column's list below row 2: a column locked on prefilled rows
    gets its list only where it can be filled, so a locked cell offers no arrow. A column whose
    first row falls past the sheet gets no list."""
    logger.trace(f"Adding dropdowns to Excel: file={file_path}, sheet={sheet_name}")
    wb = load_workbook(file_path)
    ws = wb[sheet_name]
    header_row = 1
    max_row = ws.max_row + max_extra_rows  # extend range
    # Guard against a header-only sheet (0 data rows) with no extra rows requested,
    # which would otherwise produce an inverted range like "X2:X1" and crash below.
    max_row = max(max_row, 2)

    dropdown_count = 0

    # Create a hidden sheet for dropdown values if it doesn't exist
    hidden_sheet_name = "_DropdownValues"
    if hidden_sheet_name not in wb.sheetnames:
        hidden_ws = wb.create_sheet(hidden_sheet_name)
        hidden_ws.sheet_state = 'hidden'  # Hide the sheet
        # Start from row 1
        current_hidden_row = 1
    else:
        hidden_ws = wb[hidden_sheet_name]
        hidden_ws.sheet_state = 'hidden'
        # Find the next available row by finding the last non-empty cell in column A
        # Check from bottom up for efficiency
        current_hidden_row = 1
        if hidden_ws.max_row > 0:
            for row in range(hidden_ws.max_row, 0, -1):
                if hidden_ws.cell(row=row, column=1).value is not None:
                    current_hidden_row = row + 2  # Leave a gap of 1 row
                    break

    for column_header, options in dropdowns.items():
        if not options:
            continue

        allow_blank = (allow_blank_map or {}).get(column_header, True)

        # Find the column for this header
        col_letter = None
        for cell in ws[header_row]:
            if cell.value == column_header:
                col_letter = cell.column_letter
                break

        if not col_letter:
            logger.warning(f"Column header '{column_header}' not found in sheet '{sheet_name}'")
            continue

        first_row = (first_row_by_header or {}).get(column_header, 2)
        if first_row > max_row:
            continue

        # Write dropdown values to hidden sheet starting from current_hidden_row
        start_row = current_hidden_row
        for idx, option in enumerate(options, start=start_row):
            # If a value starts with =, +, -, or @ it can be treated as a formula.
            # Prefix with an apostrophe so it is always interpreted as plain text.
            raw_value = str(option)
            if raw_value and raw_value[0] in ("=", "+", "-", "@"):
                cell_value = "'" + raw_value
            else:
                cell_value = raw_value

            hidden_ws.cell(row=idx, column=1).value = cell_value

        end_row = start_row + len(options) - 1

        # Create the formula reference to the hidden sheet
        # Format: '_DropdownValues'!$A$start_row:$A$end_row
        # Use INDIRECT for better compatibility, or direct reference
        formula = f"'{hidden_sheet_name}'!$A${start_row}:$A${end_row}"

        # Create data validation with reference to hidden sheet
        dv = DataValidation(
            type="list",
            formula1=formula,
            allow_blank=allow_blank,
            showErrorMessage=True,
            showInputMessage=True
        )
        dv.error = "Please select from the list"
        dv.errorTitle = "Invalid Entry"
        dv.prompt = "Select a value from the dropdown"
        dv.promptTitle = "Select Value"

        # Apply validation to the column (skip header row)
        dv.add(f"{col_letter}{first_row}:{col_letter}{max_row}")
        ws.add_data_validation(dv)

        # Move to next position in hidden sheet (leave a gap of 1 row)
        current_hidden_row = end_row + 2
        dropdown_count += 1
        logger.debug(f"Added dropdown to column '{column_header}' with {len(options)} options using hidden sheet (rows {start_row}-{end_row})")

    wb.save(file_path)
    logger.info(f"Added {dropdown_count} dropdowns to sheet '{sheet_name}'")


def lock_excel_columns(
        file_path: str,
        sheet_name: str,
        column_headers_to_unlock: List[Union[str, int]]
) -> None:
    """
    Locks the entire Excel sheet except the specified columns by header name or index.

    Args:
        file_path: Path to the Excel file.
        sheet_name: Name of the sheet to modify.
        column_headers_to_unlock: List of column headers (e.g., 'Selection?') or 1-based column indices to keep editable.
    """
    wb = load_workbook(file_path)
    ws = wb[sheet_name]

    # Find column indices to unlock based on header names or 1-based indices
    column_indices_to_unlock = set()
    for identifier in column_headers_to_unlock:
        if isinstance(identifier, str):
            for col_index, cell in enumerate(ws[1], 1):  # Header is assumed to be in the first row
                if cell.value and str(cell.value).strip() == identifier.strip():
                    column_indices_to_unlock.add(col_index)
                    break
        elif isinstance(identifier, int):
            column_indices_to_unlock.add(identifier)

    max_rows = ws.max_row

    # Lock all cells by default
    for row in range(1, max_rows + 1):
        for col in range(1, ws.max_column + 1):
            ws.cell(row=row, column=col).protection = Protection(locked=True)

    # Unlock only the specified columns
    for col_index in column_indices_to_unlock:
        for row in range(1, max_rows + 1):
            ws.cell(row=row, column=col_index).protection = Protection(locked=False)

    # Enable worksheet protection and allow selection of unlocked cells
    ws.protection.sheet = True
    ws.protection.formatColumns = True
    wb.save(file_path)


def lock_prefilled_rows_in_excel(
    file_path: str,
    sheet_name: str,
    editable_columns: list,
    total_rows: int,
    total_columns: int,
    always_locked_columns: list = None,  # new parameter
    extra_append_rows: int = 1000
):
    always_locked_columns = always_locked_columns or []

    wb = load_workbook(file_path)
    ws = wb[sheet_name]

    grey_fill = PatternFill(start_color="D3D3D3", end_color="D3D3D3", fill_type="solid")
    no_fill = PatternFill()  # reset

    # Get header row values
    header_row = [cell.value for cell in ws[1]]

    # Editable column indices
    editable_indices = [
        i + 1 for i, col in enumerate(header_row)
        if col and any(c in col for c in editable_columns)
    ]

    # Always locked column indices
    always_locked_indices = [
        i + 1 for i, col in enumerate(header_row)
        if col and any(c in col for c in always_locked_columns)
    ]

    # Lock prefilled rows completely (grey out non-editable cells)
    # Data rows start at row 2; end at row (1 + total_rows)
    prefilled_start_row = 2
    prefilled_end_row = 1 + total_rows
    for row_idx in range(prefilled_start_row, prefilled_end_row + 1):
        for col_idx in range(1, total_columns + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            # If column is editable -> unlock
            if col_idx in editable_indices:
                cell.protection = Protection(locked=False)
                cell.fill = no_fill
            # If column is always locked -> lock + grey
            elif col_idx in always_locked_indices:
                cell.protection = Protection(locked=True)
                cell.fill = grey_fill
            else:
                # other prefilled cells -> lock + grey
                cell.protection = Protection(locked=True)
                cell.fill = grey_fill

    # Leave appendable rows mostly unlocked, but respect always_locked columns.
    # For performance, avoid applying any fill styles on extra rows – only
    # adjust protection flags so the user experience is preserved without
    # expensive formatting operations on thousands of empty cells.
    append_start_row = prefilled_end_row + 1
    append_end_row = prefilled_end_row + extra_append_rows
    for row_idx in range(append_start_row, append_end_row + 1):
        for col_idx in range(1, total_columns + 1):
            cell = ws.cell(row=row_idx, column=col_idx)
            if col_idx in always_locked_indices:
                cell.protection = Protection(locked=True)
            else:
                cell.protection = Protection(locked=False)

    # Enable protection
    ws.protection.select_unlocked_cells = True
    ws.protection.formatColumns = True
    ws.protection.insertRows = True
    ws.protection.sheet = True
    ws.protection.enable()

    wb.save(file_path)


def add_validations_to_excel(file_path: str,
                             sheet_name: str,
                             validations: Dict[str, Dict[str, str]],
                             allow_blank_map: Dict[str, bool],
                             max_extra_rows: int = 1000
                             ):
    """
    Adds Excel data validation (pattern + uniqueness) to specified columns.
    :param file_path: Excel file path
    :param sheet_name: Sheet where validation needs to be added
    :param validations: Dict[column_name] = {"type": "regex"/"unique", "pattern"/"message": str}
    :param allow_blank_map: Dict[str,bool]
    :param max_extra_rows: Maximum extra number of rows to allow
    """
    wb = load_workbook(file_path)
    ws = wb[sheet_name]

    header_row = 1
    max_row = ws.max_row + max_extra_rows  # allow future rows for data entry
    # Ensure max_row is at least 2 (header row is 1, data starts at row 2)
    max_row = max(max_row, 2)
    header_cells = {cell.value.strip(): cell for cell in ws[header_row] if cell.value}

    for col_name, config in validations.items():
        header_cell = header_cells.get(col_name)
        if not header_cell:
            continue

        col_idx = header_cell.column
        col_letter = get_column_letter(col_idx)
        data_range = f"{col_letter}2:{col_letter}{max_row}"
        allow_blank = allow_blank_map.get(col_name, True)

        if config["type"] == "regex":
            pattern = config["pattern"]
            # Handle known simple patterns
            if pattern == "^\\d{10}$":  # 10-digit number validation
                formula = f'AND(ISNUMBER({col_letter}2),LEN({col_letter}2)=10)'
                dv = DataValidation(type="custom", formula1=formula,
                                    showErrorMessage=True, error=config.get("message", "Invalid value"),allow_blank=allow_blank)
                ws.add_data_validation(dv)
                dv.add(data_range)
            else:
                # For unknown/complex regex, just add a comment instead of hard validation
                for cell in ws[data_range]:
                    for c in cell:
                        c.comment = Comment(f"Validation: {config['message']}", "System")

        elif config["type"] == "unique":
            # Enforce uniqueness using COUNTIF formula
            if allow_blank:
                formula = f'OR(LEN({col_letter}2)=0, COUNTIF(${col_letter}:${col_letter},{col_letter}2)=1)'
            else:
                formula = f'COUNTIF(${col_letter}:${col_letter},{col_letter}2)=1'
            dv_unique = DataValidation(type="custom", formula1=formula,
                                       showErrorMessage=True, error=config.get("message", "Must be unique"),allow_blank=allow_blank)
            ws.add_data_validation(dv_unique)
            dv_unique.add(data_range)

    wb.save(file_path)


def autofit_columns(
    file_path: str,
    sheet_name: str,
    auto_fit: bool = True,
    default_width: int = 20,
    max_width: int = 40,
    enable_wrap_text: bool = True,
    max_rows_to_scan: Optional[int] = None,
) -> None:
    """
    Adjust column widths in a given Excel sheet and optionally apply wrap text.

    Args:
        file_path: Path to the Excel file
        sheet_name: Name of the sheet to adjust
        auto_fit: If True, width is based on longest text length in each column
        default_width: Default width if auto_fit is False
        max_width: Maximum allowed column width
        enable_wrap_text: If True, applies wrap text to all cells
    """
    wb = load_workbook(file_path)
    if sheet_name not in wb.sheetnames:
        raise ValueError(f"Sheet '{sheet_name}' not found in {file_path}")

    ws = wb[sheet_name]

    # Limit how many rows we scan per column for width calculation.
    # This keeps the operation fast on very large sheets while still
    # basing widths on real data instead of a fixed default.
    if max_rows_to_scan is not None and max_rows_to_scan > 0:
        max_row = min(ws.max_row, max_rows_to_scan)
    else:
        max_row = ws.max_row

    # One pass per column: width + wrap together (faster on large sheets than two full scans).
    wrap_alignment = Alignment(wrap_text=True) if enable_wrap_text else None

    for i, col in enumerate(ws.iter_cols(min_row=1, max_row=max_row), start=1):
        col_letter = get_column_letter(i)

        if auto_fit:
            max_length = 0
            for cell in col:
                value = cell.value
                if value is not None:
                    text = str(value)
                    if len(text) > max_length:
                        max_length = len(text)
                if wrap_alignment is not None:
                    cell.alignment = wrap_alignment

            if max_length == 0:
                max_length = default_width

            ws.column_dimensions[col_letter].width = min(max_length + 2, max_width)
        else:
            ws.column_dimensions[col_letter].width = default_width
            if wrap_alignment is not None:
                for cell in col:
                    cell.alignment = wrap_alignment

    wb.save(file_path)


def add_non_blank_validations_to_file(
    file_path: str,
    sheet_name: str,
    facility_schema: List[Dict[str, Any]],
    allow_blank_map: Dict[str, bool]
) -> None:
    """
    Add non-blank validations to an Excel sheet given file path and sheet name.

    :param file_path: Path to the Excel file
    :param sheet_name: Name of the worksheet where validations should be applied
    :param facility_schema: List of dicts with column definitions
    :param allow_blank_map: Dict {header_name: bool} to override allow_blank
    """
    try:
        wb = load_workbook(file_path)
        if sheet_name not in wb.sheetnames:
            raise ValueError(f"Sheet '{sheet_name}' not found in {file_path}")

        ws = wb[sheet_name]

        for col_idx, col in enumerate(facility_schema, start=1):
            # Match how headers are generated
            mandatory_indicator = "(Mandatory)" if col.get("required") else ""
            header_name = f"{col.get('name')} {mandatory_indicator}".strip()

            required = col.get("required", False)

            # Skip if regex/dropdown/unique present
            has_rule = any(k in col for k in ("regex", "unique", "dropdown"))

            if required and not has_rule:
                # Default allow_blank = False for required, unless overridden
                allow_blank = allow_blank_map.get(header_name, not required)
                col_letter = get_column_letter(col_idx)

                dv = DataValidation(
                    type="custom",
                    formula1=f'LEN(TRIM({col_letter}2))>0',
                    allow_blank=allow_blank,
                    showErrorMessage=True,
                    error="This field cannot be left blank"
                )
                ws.add_data_validation(dv)
                dv.add(f"{col_letter}2:{col_letter}1048576")

        wb.save(file_path)

    except Exception as e:
        raise


BOUNDARY_LISTS_SHEET = "_BoundaryLists"


def _write_text(ws, row: int, column: int, value: str) -> None:
    """Write `value` as a plain string. openpyxl stores a string starting with '=' as a
    formula, and an apostrophe prefix would become part of the value (so the dropdown would
    offer "'=X" and the upload would not match), so set the cell's type instead."""
    cell = ws.cell(row=row, column=column, value=value)
    cell.data_type = "s"


def add_dependent_boundary_dropdowns(
        file_path: str,
        sheet_name: str,
        boundary_records: List[Dict[str, str]],
        state_header: str = "State",
        district_header: str = "District",
        block_header: str = "Block",
        max_extra_rows: int = 1000,
        first_row: int = 2,
) -> None:
    """Cascading State -> District -> Block dropdowns on `sheet_name`, from `first_row` down
    (below the prefilled rows, where these columns are locked).

    `boundary_records` are rows with localized "State", "District" and "Block" display
    names - the same rows written to the BlockBoundaryCodes sheet - so the lists offer
    exactly the boundaries in the template, and an upload still resolves by display name.

    Layout, on a very-hidden sheet `_BoundaryLists`:
      * column A - every state, workbook name BL_STATES;
      * columns B:C - BL_DMAP: state -> name of that state's district list;
      * columns D:E - BL_BMAP: "state|district" -> name of that district's block list.
        The key carries the state because district names repeat across states (Bilaspur);
      * F1 - left empty, named BL_NONE: the list a row gets while its parent is blank;
      * from column G - one column per list, named BL_D_<n> (districts of a state) and
        BL_B_<n> (blocks of a district). Running numbers, because a display name is not a
        legal Excel name.
    District and Block validate against INDIRECT(IFERROR(VLOOKUP(...), "BL_NONE")) of the
    cells to their left, with relative rows, so each row offers the children of its own
    selection - and an empty list, rather than Excel's #N/A, until that selection is made.

    Headers are matched with or without the " (Mandatory)" suffix; a missing column is
    skipped with a warning rather than failing the template.
    """
    tree: Dict[str, Dict[str, set]] = {}
    for record in boundary_records:
        state = str(record.get("State") or "").strip()
        district = str(record.get("District") or "").strip()
        block = str(record.get("Block") or "").strip()
        if not state:
            continue
        districts = tree.setdefault(state, {})
        if district:
            blocks = districts.setdefault(district, set())
            if block:
                blocks.add(block)
    if not tree:
        logger.warning("No boundaries to build State/District/Block dropdowns from")
        return

    wb = load_workbook(file_path)
    ws = wb[sheet_name]

    letters: Dict[str, str] = {}
    for cell in ws[1]:
        if cell.value is not None:
            letters[_header_base_name(cell.value).lower()] = cell.column_letter
    state_col = letters.get(state_header.lower())
    district_col = letters.get(district_header.lower())
    block_col = letters.get(block_header.lower())
    if not state_col:
        logger.warning(f"No '{state_header}' column in '{sheet_name}'; boundary dropdowns skipped")
        return

    if BOUNDARY_LISTS_SHEET in wb.sheetnames:
        del wb[BOUNDARY_LISTS_SHEET]
    lists = wb.create_sheet(BOUNDARY_LISTS_SHEET)
    lists.sheet_state = "veryHidden"
    ref_sheet = quote_sheetname(BOUNDARY_LISTS_SHEET)

    def define(name: str, ref: str) -> None:
        if name in wb.defined_names:
            del wb.defined_names[name]
        wb.defined_names[name] = DefinedName(name, attr_text=f"{ref_sheet}!{ref}")

    states = sorted(tree, key=str.casefold)
    for row, state in enumerate(states, start=1):
        _write_text(lists, row, 1, state)
    define("BL_STATES", f"$A$1:$A${len(states)}")

    # F1 stays empty: with no State (or District) in the row the lookup fails, and the list
    # falls back to this blank cell instead of offering Excel's #N/A as the only choice.
    define("BL_NONE", "$F$1")
    next_col = 7  # G
    d_map_row = b_map_row = 0
    list_no = 0
    for state in states:
        districts = sorted(tree[state], key=str.casefold)
        if not districts:
            continue
        list_no += 1
        d_name = f"BL_D_{list_no}"
        letter = get_column_letter(next_col)
        for row, district in enumerate(districts, start=1):
            _write_text(lists, row, next_col, district)
        define(d_name, f"${letter}$1:${letter}${len(districts)}")
        next_col += 1
        d_map_row += 1
        _write_text(lists, d_map_row, 2, state)
        lists.cell(row=d_map_row, column=3, value=d_name)

        for district in districts:
            blocks = sorted(tree[state][district], key=str.casefold)
            if not blocks:
                continue
            list_no += 1
            b_name = f"BL_B_{list_no}"
            letter = get_column_letter(next_col)
            for row, block in enumerate(blocks, start=1):
                _write_text(lists, row, next_col, block)
            define(b_name, f"${letter}$1:${letter}${len(blocks)}")
            next_col += 1
            b_map_row += 1
            _write_text(lists, b_map_row, 4, f"{state}|{district}")
            lists.cell(row=b_map_row, column=5, value=b_name)

    if d_map_row:
        define("BL_DMAP", f"$B$1:$C${d_map_row}")
    if b_map_row:
        define("BL_BMAP", f"$D$1:$E${b_map_row}")

    last_row = max(ws.max_row + max_extra_rows, 2)
    if first_row > last_row:
        logger.info(f"No rows to fill in '{sheet_name}'; boundary dropdowns skipped")
        return

    def validate(col: str, formula: str, what: str, prompt: str) -> None:
        dv = DataValidation(type="list", formula1=formula, allow_blank=True,
                            showErrorMessage=True, showInputMessage=True)
        dv.error = f"Please select a {what} from the list"
        dv.errorTitle = "Invalid Entry"
        dv.prompt = prompt
        dv.promptTitle = f"Select {what}"
        dv.add(f"{col}{first_row}:{col}{last_row}")
        ws.add_data_validation(dv)

    validate(state_col, "BL_STATES", "state", "Select a state from the dropdown")
    if district_col and d_map_row:
        validate(district_col,
                 f'INDIRECT(IFERROR(VLOOKUP(${state_col}{first_row},BL_DMAP,2,FALSE),"BL_NONE"))',
                 "district", "Select the State first, then a district from the dropdown")
    if block_col and district_col and b_map_row:
        validate(block_col,
                 f'INDIRECT(IFERROR(VLOOKUP(${state_col}{first_row}&"|"&${district_col}{first_row},BL_BMAP,2,FALSE),"BL_NONE"))',
                 "block", "Select the State and District first, then a block from the dropdown")

    wb.save(file_path)
    logger.info(f"Added State/District/Block dropdowns to '{sheet_name}': {len(states)} states, "
                f"{d_map_row} district lists, {b_map_row} block lists")


def _header_base_name(header: Any) -> str:
    if header is None:
        return ""
    return str(header).replace(" (Mandatory)", "").strip().lower()


def _column_letter_for_base(letter_by_header: Dict[str, str], base_target: str) -> Optional[str]:
    for h, letter in letter_by_header.items():
        if _header_base_name(h) == base_target:
            return letter
    return None


def _facility_category_column_letter(letter_by_header: Dict[str, str]) -> Optional[str]:
    for h, letter in letter_by_header.items():
        base = _header_base_name(h)
        if base in ("Category of Facility (Mandatory)", "facility category", "category"):
            return letter
    return None


def add_facility_category_conditional_validations(file_path: str, sheet_name: str) -> None:
    """
    Excel client-side rules aligned with facility_validator:
    - HEALTH: at least one of HFR ID or NIN ID (MDMS atLeastOneRequired semantics)
    - any other category (ANGANWADI, RAITHA_SAMPARKA_KENDRA, ...): PoC Username required
    """
    try:
        wb = load_workbook(file_path)
        if sheet_name not in wb.sheetnames:
            return

        ws = wb[sheet_name]
        letter_by_header: Dict[str, str] = {}
        for cell in ws[1]:
            if cell.value is None:
                continue
            letter_by_header[str(cell.value).strip()] = cell.column_letter

        cat_letter = _facility_category_column_letter(letter_by_header)
        hfr_letter = _column_letter_for_base(letter_by_header, "hfr id")
        nin_letter = _column_letter_for_base(letter_by_header, "nin id")
        poc_letter = _column_letter_for_base(letter_by_header, "poc username")

        max_row = max(ws.max_row + 1000, 2)

        if cat_letter and hfr_letter and nin_letter:
            hfr_or_nin_formula = (
                f'=IF(UPPER(TRIM(${cat_letter}2))<>"HEALTH",TRUE,'
                f'OR(LEN(TRIM({hfr_letter}2))>0,LEN(TRIM({nin_letter}2))>0))'
            )
            dv_hfr_nin = DataValidation(
                type="custom",
                formula1=hfr_or_nin_formula,
                allow_blank=True,
                showErrorMessage=True,
                errorTitle="Validation",
                error=ERR_HFR_OR_NIN_REQUIRED_WHEN_HEALTH,
            )
            ws.add_data_validation(dv_hfr_nin)
            dv_hfr_nin.add(f"{hfr_letter}2:{hfr_letter}{max_row}")
            dv_hfr_nin.add(f"{nin_letter}2:{nin_letter}{max_row}")

        if cat_letter and poc_letter:
            poc_formula = (
                f'=IF(OR(LEN(TRIM(${cat_letter}2))=0,UPPER(TRIM(${cat_letter}2))="HEALTH"),TRUE,'
                f'LEN(TRIM({poc_letter}2))>0)'
            )
            dv_poc = DataValidation(
                type="custom",
                formula1=poc_formula,
                allow_blank=True,
                showErrorMessage=True,
                errorTitle="Validation",
                error=ERR_POC_USERNAME_REQUIRED_WHEN_NOT_HEALTH,
            )
            ws.add_data_validation(dv_poc)
            dv_poc.add(f"{poc_letter}2:{poc_letter}{max_row}")

        wb.save(file_path)
    except Exception as e:
        logger.warning(f"Skipping facility category conditional Excel validation: {e}")


def add_health_category_hfr_nin_validations(
    file_path: str,
    sheet_name: str,
) -> None:
    """Backward-compatible alias; applies HEALTH HFR/NIN and non-HEALTH PoC Username rules."""
    add_facility_category_conditional_validations(file_path, sheet_name)


BOUNDARY_TEMPLATE_SHEET = "Boundary Data"
# A pattern that only lists literal choices, e.g. ^(Block|Sub-district|Both)$ - offered as a
# dropdown in the template.
_CHOICE_PATTERN = re.compile(r"^\^\(([^()\[\]\\*+?{}.$^]+(?:\|[^()\[\]\\*+?{}.$^]+)*)\)\$$")


def schema_choices(pattern):
    """The literal values a column's pattern allows, or None if it isn't a plain choice list."""
    match = _CHOICE_PATTERN.match(pattern or "")
    return match.group(1).split("|") if match else None


def write_boundary_template(path: str, columns, rows: int = 5000) -> None:
    """The empty boundary ingestion template, one column per BoundaryIngestionSchema column in
    the schema's order. Every column is text-formatted so Excel keeps codes as typed, and a
    column whose pattern is a plain choice list gets those choices as a dropdown."""
    from openpyxl import Workbook
    from openpyxl.styles import Font
    from openpyxl.worksheet.datavalidation import DataValidation

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = BOUNDARY_TEMPLATE_SHEET
    names = [column.name for column in columns if column.name]
    sheet.append(names)
    for cell in sheet[1]:
        cell.font = Font(bold=True)
    for index, column in enumerate([c for c in columns if c.name], start=1):
        letter = sheet.cell(row=1, column=index).column_letter
        sheet.column_dimensions[letter].width = max(16, len(column.name) + 4)
        # A column style, not per-cell formats, so the sheet has no pre-filled empty rows.
        sheet.column_dimensions[letter].number_format = "@"
        choices = schema_choices(column.pattern)
        if choices:
            dropdown = DataValidation(type="list", formula1='"%s"' % ",".join(choices),
                                      allow_blank=not column.required, showErrorMessage=True,
                                      errorTitle=column.name,
                                      error="Pick one of: %s" % ", ".join(choices))
            dropdown.add("%s2:%s%d" % (letter, letter, rows + 1))
            sheet.add_data_validation(dropdown)
    sheet.freeze_panes = "A2"
    workbook.save(path)


def hide_columns_by_header(file_path: str, sheet_name: str, headers: List[str]) -> None:
    """Hides the columns whose header (ignoring " (Mandatory)" and case) is one of `headers`. The
    columns stay in the sheet, so anything reading them by header still finds them."""
    wanted = {_header_base_name(header) for header in headers}
    wb = load_workbook(file_path)
    ws = wb[sheet_name]
    for cell in ws[1]:
        if _header_base_name(cell.value) in wanted:
            ws.column_dimensions[cell.column_letter].hidden = True
    wb.save(file_path)


def lock_columns_by_header(file_path: str, sheet_name: str, headers: List[str]) -> None:
    """Makes the columns whose header (matched as in `hide_columns_by_header`) is one of `headers`
    read-only, and leaves the rest of the sheet editable.

    The sheet is protected with every other column unlocked at the column level, so new rows can be
    typed, pasted and picked from dropdowns as before. Columns can still be resized, hidden and
    unhidden; a locked column stays read-only either way. Headers stay locked.
    """
    wanted = {_header_base_name(header) for header in headers}
    wb = load_workbook(file_path)
    ws = wb[sheet_name]
    for cell in ws[1]:
        locked = _header_base_name(cell.value) in wanted
        ws.column_dimensions[cell.column_letter].protection = Protection(locked=locked)
        for row in range(2, ws.max_row + 1):
            ws.cell(row=row, column=cell.column).protection = Protection(locked=locked)
    ws.protection.sheet = True
    ws.protection.selectLockedCells = False
    ws.protection.selectUnlockedCells = False
    ws.protection.insertRows = False
    ws.protection.deleteRows = False
    ws.protection.formatColumns = False
    ws.protection.enable()
    wb.save(file_path)
