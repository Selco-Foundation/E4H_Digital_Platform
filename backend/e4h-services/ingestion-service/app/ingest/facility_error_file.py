"""The facility Bulk Add result file.

Both stages (validate and create) hand back the uploaded workbook itself, edited in place with
openpyxl, so its dropdowns, hidden columns and other sheets survive. Every row stays in it, each
with its outcome in the ``status`` / ``error`` columns. Statuses in an uploaded file are ignored,
so it can be corrected and uploaded again as a new batch; rows that were already added fail
there as duplicates in facility-service.
"""
from typing import Dict, Tuple

import pandas as pd
from openpyxl.styles import Font
from openpyxl.workbook import Workbook

STATUS_COLUMN = "status"
ERROR_COLUMN = "error"
FIRST_DATA_ROW = 2


def reset_status_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Every upload is a new batch: a status or error carried over from an earlier pass (a
    re-uploaded error file) is ignored, so a corrected row is judged afresh."""
    df[STATUS_COLUMN] = ""
    df[ERROR_COLUMN] = ""
    df[STATUS_COLUMN] = df[STATUS_COLUMN].astype(object)
    df[ERROR_COLUMN] = df[ERROR_COLUMN].astype(object)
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
    """Writes each row's status and reason, keeping every data row.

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


def clear_status_columns(wb: Workbook, sheet_name: str) -> None:
    """Blanks status and error in every row, for a workbook going on to the create stage clean."""
    ws = wb[sheet_name]
    headers = [cell.value for cell in ws[1]]
    for name in (STATUS_COLUMN, ERROR_COLUMN):
        if name in headers:
            column = headers.index(name) + 1
            for row in range(FIRST_DATA_ROW, ws.max_row + 1):
                # Assigned, not passed to ws.cell(): openpyxl ignores value=None there.
                ws.cell(row=row, column=column).value = None
