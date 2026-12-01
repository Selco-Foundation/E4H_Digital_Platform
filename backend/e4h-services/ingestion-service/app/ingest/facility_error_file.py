"""The facility Bulk Add result files.

Both stages (validate and create) hand back the uploaded workbook itself, edited in place with
openpyxl, so its dropdowns, hidden columns and other sheets survive. Every row stays in it.

A row with a Facility Id was added in an earlier pass (create writes the new id into the row).
Neither stage validates or sends it again, and its status and note from that pass are left as
they are. Every other row is judged afresh on each upload, whatever status it carries.
"""
from typing import Dict, Iterable, Optional, Tuple

import pandas as pd
from openpyxl.styles import Font
from openpyxl.workbook import Workbook

STATUS_COLUMN = "status"
ERROR_COLUMN = "error"
FACILITY_ID_COLUMN = "Facility Id"
FIRST_DATA_ROW = 2


def already_added(df: pd.DataFrame) -> pd.Series:
    """True for each row that names a facility, so was added in an earlier pass."""
    if FACILITY_ID_COLUMN not in df.columns:
        return pd.Series(False, index=df.index)
    ids = df[FACILITY_ID_COLUMN]
    return (ids.notna() & (ids.astype(str).str.strip() != "")).astype(bool)


def reset_status_columns(df: pd.DataFrame, keep: Optional[pd.Series] = None) -> pd.DataFrame:
    """Every upload is a new batch: a status or error carried over from an earlier pass (a
    re-uploaded error file) is ignored, so a corrected row is judged afresh. Rows in `keep` hold on
    to theirs."""
    for name in (STATUS_COLUMN, ERROR_COLUMN):
        previous = (df[name] if name in df.columns else pd.Series("", index=df.index)).astype(object)
        previous = previous.where(previous.notna(), "")
        df[name] = previous.where(keep, "") if keep is not None else ""
        df[name] = df[name].astype(object)
    return df


def _status_columns(ws) -> Tuple[int, int]:
    """Column numbers of status and error, adding the headers when the sheet has none."""
    headers = [cell.value for cell in ws[1]]
    positions = {}
    for name in (STATUS_COLUMN, ERROR_COLUMN):
        if name in headers:
            positions[name] = headers.index(name) + 1
        else:
            headers.append(name)
            positions[name] = len(headers)
            ws.cell(row=1, column=positions[name], value=name).font = Font(bold=True)
    return positions[STATUS_COLUMN], positions[ERROR_COLUMN]


def write_row_statuses(wb: Workbook, sheet_name: str, statuses: Dict[int, Tuple[str, str]]) -> None:
    """Writes the status and reason of the rows in `statuses`; every other row is left as it is.

    `statuses` maps the DataFrame index of a row (read with pandas from the same sheet, so row
    ``i`` is sheet row ``i + 2``) to its (status, error).
    """
    ws = wb[sheet_name]
    status_col, error_col = _status_columns(ws)
    for index, (status, error) in statuses.items():
        row = index + FIRST_DATA_ROW
        # Assigned, not passed to ws.cell(): openpyxl ignores value=None there.
        ws.cell(row=row, column=status_col).value = status
        ws.cell(row=row, column=error_col).value = error or None


def write_facility_ids(wb: Workbook, sheet_name: str, facility_ids: Dict[int, str]) -> None:
    """Writes each created facility's id into its row, indexed as in `write_row_statuses`."""
    ws = wb[sheet_name]
    headers = [cell.value for cell in ws[1]]
    if FACILITY_ID_COLUMN not in headers:
        return
    column = headers.index(FACILITY_ID_COLUMN) + 1
    for index, facility_id in facility_ids.items():
        ws.cell(row=index + FIRST_DATA_ROW, column=column).value = facility_id


def clear_status_columns(wb: Workbook, sheet_name: str, rows: Optional[Iterable[int]] = None) -> None:
    """Blanks status and error, for a workbook going on to the create stage clean. Only the rows
    in `rows` (DataFrame indexes) when given; every data row otherwise."""
    ws = wb[sheet_name]
    headers = [cell.value for cell in ws[1]]
    sheet_rows = (range(FIRST_DATA_ROW, ws.max_row + 1) if rows is None
                  else [index + FIRST_DATA_ROW for index in rows])
    for name in (STATUS_COLUMN, ERROR_COLUMN):
        if name in headers:
            column = headers.index(name) + 1
            for row in sheet_rows:
                # Assigned, not passed to ws.cell(): openpyxl ignores value=None there.
                ws.cell(row=row, column=column).value = None
