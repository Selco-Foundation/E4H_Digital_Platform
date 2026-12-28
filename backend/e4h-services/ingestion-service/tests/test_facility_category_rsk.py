import pandas as pd

from app.utils.facility_validator import (
    collect_poc_username_errors_for_row,
    normalize_facility_category_value,
    uses_poc_username_facility_category,
)
from app.utils.project_category import category_from_project_type_name

CATEGORY = "Category of Facility (Mandatory)"
POC_USERNAME = "PoC Username"
SCHEMA = [{"code": "facility_poc_username", "name": "PoC Username"}]


def _row(category, poc_username=""):
    df = pd.DataFrame([{CATEGORY: category, POC_USERNAME: poc_username}])
    return df.iloc[0], df


def test_category_name_reads_as_mdms_code():
    assert normalize_facility_category_value(_row("Raitha Samparka Kendra")[0]) == "RAITHA_SAMPARKA_KENDRA"
    assert normalize_facility_category_value(_row("Anganwadi")[0]) == "ANGANWADI"
    assert normalize_facility_category_value(_row(" Health ")[0]) == "HEALTH"
    assert normalize_facility_category_value(_row("")[0]) == ""


def test_only_non_health_categories_use_poc_username():
    assert uses_poc_username_facility_category("ANGANWADI")
    assert uses_poc_username_facility_category("RAITHA_SAMPARKA_KENDRA")
    assert not uses_poc_username_facility_category("HEALTH")
    assert not uses_poc_username_facility_category("")


def test_rsk_row_without_poc_username_is_rejected():
    row, df = _row("Raitha Samparka Kendra")
    errors = collect_poc_username_errors_for_row(row, 0, df, SCHEMA)
    assert errors == ["PoC Username is required when Facility Category is RAITHA_SAMPARKA_KENDRA."]


def test_rsk_row_with_poc_username_and_health_row_pass():
    row, df = _row("Raitha Samparka Kendra", "rsk.user1")
    assert collect_poc_username_errors_for_row(row, 0, df, SCHEMA) == []
    row, df = _row("Health")
    assert collect_poc_username_errors_for_row(row, 0, df, SCHEMA) == []


def test_project_type_suffix_maps_to_rsk():
    assert category_from_project_type_name("DRE for RSK - Raitha Samparka Kendra") == "RAITHA_SAMPARKA_KENDRA"
    assert category_from_project_type_name("DRE for RSK - RSK") == "RAITHA_SAMPARKA_KENDRA"
    assert category_from_project_type_name("DRE for Anganwadis - Anganwadis") == "ANGANWADI"
