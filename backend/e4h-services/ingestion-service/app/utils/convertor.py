import datetime
import json
import time
from typing import Dict, Any, Optional, List, Union
from datetime import datetime

import pandas as pd
from pandas import Series
from psycopg.types import none
from pydantic import ValidationError
from sqlalchemy import false, true

from app.core.logging import AppLogger
from app.schemas.boundary import Boundary
from app.schemas.request_info import RequestInfo
from app.schemas.vendor import Vendor
from app.schemas.vendor_ingestion_shema_response import (
    MDMS, IngestionSchemaResponse, MDMSAuditDetails, MDMSColumn, MDMSData,
    MDMSDataSource, ResponseInfo)

from app.ingest.facility_vendor import cell_text, find_vendor_column
from app.utils.facility_validator import format_col_name, parse_coordinate
from app.utils.facility_solar_config_validator import (
    COLUMN_CODE_FACILITY_TYPE,
    COLUMN_CODE_SOLUTION_DESIGN,
    COLUMN_CODE_SYSTEM_TYPE,
    COLUMN_CODE_TOTAL_CAPACITY,
    _mdms_name_to_code_map,
    resolve_display_to_code,
)

logger = AppLogger().get_logger()


def format_facility_data_for_template(
    facility_data: List[Dict[str, Any]],
    facility_schema: List[Dict[str, Any]],
    headers: List[str],
    type: str = None,
) -> List[Dict[str, Any]]:
    """
    Converts raw facility data into rows, aligned with `headers`
    (already computed from facility_schema in generate_template_file).
    """

    def get_nested_value(data: Dict[str, Any], path: str):
        cur = data
        for part in path.split("."):
            if isinstance(cur, dict) and part in cur:
                cur = cur[part]
            else:
                return ""
        return "" if cur is None else cur

    compiled_cols = []
    schema_headers = headers[: len(facility_schema)]
    for col, header in zip(facility_schema, schema_headers):
        mdms_values = col.get("mdms_values") or []
        code_to_name = {mv.get("code"): mv.get("name") for mv in mdms_values if mv.get("code")}
        compiled_cols.append({
            "header": header,
            "path": col.get("code", ""),
            "type": (col.get("type") or "").strip().lower(),
            "code_to_name": code_to_name,
        })

    formatted_rows: List[Dict[str, Any]] = []
    if type and type == "project":
        for facility in facility_data:
            row = {}
            for c in compiled_cols:
                val = get_nested_value(facility, c["path"])
                if c["code_to_name"] and isinstance(val, str):
                    val = c["code_to_name"].get(val, val)

                if c["type"] in ("enum-yes-no", "boolean"):
                    if isinstance(val, bool):
                        val = "Yes" if val else "No"
                    elif isinstance(val, str):
                        val = "Yes" if val.strip().lower() in ("true", "yes", "1") else "No"
                    else:
                        val = ""
                row[c["header"]] = val

            # Add "Include in Project" column value (find the actual column name)
            include_column_name = None
            for header in headers:
                if "Include in Project" in header:
                    include_column_name = header
                    break

            if include_column_name:
                include_value = facility.get("include_in_project", "No")
                row[include_column_name] = include_value
                # Debug logging
                facility_id = facility.get("facility_id", "unknown")
                logger.debug(
                    f"Facility {facility_id} - include_in_project field: {facility.get('include_in_project', 'NOT_SET')} -> setting to: {include_value} in column: {include_column_name}")

            formatted_rows.append(row)

    elif type == "fieldplan":
        for facility in facility_data:
            row = {}
            for c in compiled_cols:
                val = get_nested_value(facility, c["path"])
                if c["code_to_name"] and isinstance(val, str):
                    val = c["code_to_name"].get(val, val)

                if c["type"] in ("enum-yes-no", "boolean"):
                    if isinstance(val, bool):
                        val = "Yes" if val else "No"
                    elif isinstance(val, str):
                        val = "Yes" if val.strip().lower() in ("true", "yes", "1") else "No"
                    else:
                        val = ""
                row[c["header"]] = val

            # Add "Include in Project" column value (find the actual column name)
            include_column_name = None
            for header in headers:
                if "Included in Installation Plan" in header:
                    include_column_name = header
                    break

            if include_column_name:
                include_value = facility.get("include_in_fieldplan", "No")
                row[include_column_name] = include_value
                # Debug logging
                facility_id = facility.get("facility_id", "unknown")
                logger.debug(
                    f"Facility {facility_id} - include_in_fieldplan field: {facility.get('include_in_fieldplan', 'NOT_SET')} -> setting to: {include_value} in column: {include_column_name}")

            formatted_rows.append(row)

    elif type == "assessment_include":
        for facility in facility_data:
            row = {}
            for c in compiled_cols:
                val = get_nested_value(facility, c["path"])
                if c["code_to_name"] and isinstance(val, str):
                    val = c["code_to_name"].get(val, val)

                if c["type"] in ("enum-yes-no", "boolean"):
                    if isinstance(val, bool):
                        val = "Yes" if val else "No"
                    elif isinstance(val, str):
                        val = "Yes" if val.strip().lower() in ("true", "yes", "1") else "No"
                    else:
                        val = ""
                row[c["header"]] = val

            include_column_name = None
            for header in headers:
                if "Include in Assessment Plan" in header:
                    include_column_name = header
                    break

            if include_column_name:
                row[include_column_name] = facility.get("include_in_assessment_plan", "")

            # Values the caller already resolved for its own columns (e.g. saved questionnaires).
            for header, value in (facility.get("template_prefill") or {}).items():
                if header in headers:
                    row[header] = value

            formatted_rows.append(row)

    return formatted_rows


def request_info_from_json(request_info_input: Union[str, Dict[str, Any]]) -> RequestInfo:
    """
    Accepts either a JSON string or a dictionary and constructs a RequestInfo object using pydantic.
    """
    try:
        if isinstance(request_info_input, str):
            data: Dict[str, Any] = json.loads(request_info_input)
        elif isinstance(request_info_input, dict):
            data = request_info_input
        else:
            raise TypeError(f"Invalid type for request_info: {type(request_info_input)}")

        return RequestInfo(**data)

    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON string in request_info_from_json: {e}", exc_info=True)
        raise
    except Exception as e:
        logger.error(f"Pydantic model creation failed in request_info_from_json: {e}", exc_info=True)
        raise


def convert_json_to_object(json_str: str) -> Optional[IngestionSchemaResponse]:
    """
    Converts a JSON string to a IngestionSchemaResponse object,
    handling nested objects.

    Args:
        json_str: The JSON string to convert.

    Returns:
        A IngestionSchemaResponse object if the conversion is successful,
        None otherwise.
    """
    try:
        data: Dict[str, Any] = json.loads(json_str)

        # Extract ResponseInfo
        response_info_data = None
        if 'ResponseInfo' in data and isinstance(data['ResponseInfo'], dict):
            try:
                response_info_data = ResponseInfo(**data['ResponseInfo'])
            except ValidationError as e:
                logger.warning(f"Validation error for ResponseInfo: {e}")
                # Provide default or None

        # Process mdms list
        mdms_objects = []
        if 'mdms' in data and isinstance(data['mdms'], list):
            for item in data['mdms']:
                if not isinstance(item, dict):
                    continue

                try:
                    # Process data field if it exists
                    if 'data' in item and isinstance(item['data'], dict):
                        data_dict = item['data']

                        # Process columns if they exist
                        columns_list = []
                        if 'columns' in data_dict and isinstance(data_dict['columns'], list):
                            for col in data_dict['columns']:
                                if not isinstance(col, dict):
                                    continue

                                # Process mdmsSource if it exists
                                if 'mdmsSource' in col and isinstance(col['mdmsSource'], dict):
                                    try:
                                        col['mdmsSource'] = MDMSDataSource(**col['mdmsSource'])
                                    except ValidationError:
                                        col['mdmsSource'] = None

                                try:
                                    columns_list.append(MDMSColumn(**col))
                                except ValidationError:
                                    # Skip invalid column
                                    pass

                            data_dict['columns'] = columns_list if columns_list else None
                        else:
                            data_dict['columns'] = None

                        try:
                            item['data'] = MDMSData(**data_dict)
                        except ValidationError:
                            item['data'] = None

                    # Process auditDetails if it exists
                    if 'auditDetails' in item and isinstance(item['auditDetails'], dict):
                        try:
                            item['auditDetails'] = MDMSAuditDetails(**item['auditDetails'])
                        except ValidationError:
                            item['auditDetails'] = None

                    # Create MDMS object
                    mdms_obj = MDMS(**item)
                    mdms_objects.append(mdms_obj)
                except ValidationError as e:
                    logger.warning(f"Validation error for MDMS item: {e}")
                    # Skip invalid item

        # Create response object with proper field names
        try:
            return IngestionSchemaResponse(
                response_info=response_info_data,
                mdms=mdms_objects if mdms_objects else None
            )
        except ValidationError as e:
            logger.warning(f"Validation error when creating response object: {e}")
            # Try with explicit field names matching the class definition
            return IngestionSchemaResponse(**{
                "ResponseInfo": response_info_data,
                "mdms": mdms_objects if mdms_objects else None
            })

    except json.JSONDecodeError as e:
        logger.error(f"Invalid JSON string in convert_json_to_object: {e}", exc_info=True)
        return None
    except ValidationError as e:
        logger.error(f"Data validation failed in convert_json_to_object: {e}", exc_info=True)
        return None
    except Exception as e:
        logger.error(f"Unexpected error in convert_json_to_object: {e}", exc_info=True)
        return None


def convert_json_to_boundary(json_str: str) -> List[Boundary]:
    data = json.loads(json_str)
    locations = [Boundary(**item) for item in data]
    return locations


def create_vendor_request(request_info: RequestInfo, vendor: Vendor):
    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "organisations": [{
            "tenantId": "in",
            "name": vendor.vendor_name,
            "code": None,
            "orgAddress": [
                {
                    "tenantId": "in",
                    "boundaryType": "country",
                    "boundaryCode": vendor.country_boundary_code,
                    "hqAddress": vendor.hq_address
                }
            ],
            "contactDetails": [
                {
                    "contactName": vendor.vendor_name,
                    "contactMobileNumber": vendor.poc_phone
                }
            ],
            "identifiers": [
                {
                    "type": vendor.identifier_type,
                    "value": vendor.identifier_value
                }
            ],
            "functions": [
                {
                    "type": "",
                    "subType": ""
                }
            ],
            "isActive": True

        }]
    }


def get_project_creation_payload(request_info: RequestInfo, project_name: str, project_type: str,
                                 parent_id:str, start_date:str, end_date:str, subType:str):
    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "Projects": [{
            "tenantId": "in",
            "name": project_name,
            "projectType": project_type,
            "parent": parent_id,
            "startDate": start_date,
            "endDate": end_date,
            "projectSubType": subType,
            "department": "",
            "description" :"",
            "referenceID" : "1"
        }],
        "isCascadingProjectDateUpdate": False,
        "apiOperation": "CREATE"
    }

def get_installation_spoc_creation_payload(request_info: RequestInfo, name:str, mobile_number:str, email:str):
    current_date = datetime.datetime.now()
    current_timestamp = int(time.mktime(current_date.timetuple()) * 1000)
    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "Employees": [
            {
                "tenantId": "in",
                "employeeStatus": "EMPLOYED",
                "dateOfAppointment": current_timestamp,
                "employeeType": "PERMANENT",
                "user": {
                    "name": name,
                    "mobileNumber": mobile_number,
                    "emailId": email,
                    "roles": [
                        {"code": "INSTALLATION_REPORT_VIEWER", "name": "Installation report viewer"},
                        {"code": "HRMS_ADMIN", "name": "Hrms admin"}
                    ],
                    "tenantId": "in",
                },
                "code": name,
                "jurisdictions": [
                    {
                        "hierarchy": "ADMIN",
                        "roles": [
                            {"code": "INSTALLATION_REPORT_VIEWER", "name": "Installation report viewer"},
                            {"value": "HRMS_ADMIN", "label": "Hrms admin"}
                        ],
                        "boundaryType": "City",
                        "boundary": "in",
                        "furnishedRolesList": "INSTALLATION_REPORT_VIEWER, HRMS_ADMIN",
                        "tenantId": "in",
                    }
                ],
                "assignments": [
                    {
                        "fromDate": current_timestamp,
                        "toDate": "",
                        "isCurrentAssignment": True,
                        "department": "DEPT_1",
                        "designation": "DESIG_01"
                    }
                ],
                "serviceHistory": [],
                "education": [],
                "tests": [],
            }
        ],
    }

def get_user_creation_payload_staff(request_info: RequestInfo, row: Series):
    current_date = datetime.datetime.now()
    current_timestamp = int(time.mktime(current_date.timetuple()) * 1000)

    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "Employees": [
            {
                "tenantId": "in",
                "employeeStatus": "EMPLOYED",
                "dateOfAppointment": current_timestamp,
                "employeeType": "PERMANENT",
                "user": {
                    "name": row.get("Name", ""),
                    "mobileNumber": row.get("Phone Number", ""),
                    "emailId": row.get("Email Address", ""),
                    "roles": [
                        {"code": "INSTALLATION_REPORT_PART_A_EDITOR", "name": "Installation Report Part A Editor"},
                        {"code": "EMPLOYEE", "name": "employee"}
                    ],
                    "tenantId": "in",
                },
                "code": row.get("Name", ""),
                "jurisdictions": [
                    {
                        "hierarchy": "ADMIN",
                        "roles": [
                            {"code": "INSTALLATION_REPORT_PART_A_EDITOR", "name": "Installation Report Part A Editor"},
                            {"code": "EMPLOYEE", "name": "employee"}
                        ],
                        "boundaryType": "City",
                        "boundary": "in",
                        "furnishedRolesList": "INSTALLATION_REPORT_PART_A_EDITOR, EMPLOYEE",
                        "tenantId": "in",
                    }
                ],
                "assignments": [
                    {
                        "fromDate": current_timestamp,
                        "toDate": "",
                        "isCurrentAssignment": True,
                        "department": "DEPT_1",
                        "designation": "DESIG_01"
                    }
                ],
                "serviceHistory": [],
                "education": [],
                "tests": [],
            }
        ],
    }

def get_user_creation_payload_supervisors(request_info: RequestInfo, row: Series):
    current_date = datetime.datetime.now()
    current_timestamp = int(time.mktime(current_date.timetuple()) * 1000)

    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "Employees": [
            {
                "tenantId": "in",
                "employeeStatus": "EMPLOYED",
                "dateOfAppointment": current_timestamp,
                "employeeType": "PERMANENT",
                "user": {
                    "name": row.get("Name", ""),
                    "mobileNumber": row.get("Phone Number", ""),
                    "emailId": row.get("Email Address", ""),
                    "roles": [
                        {"code": "INSTALLATION_REPORT_PART_B_EDITOR", "name": "Installation Report Part B Editor"},
                        {"code": "INSTALLATION_REPORT_PART_A_REVIEWER", "name": "Installation Report Part A Reviewer"},
                        {"code": "EMPLOYEE", "name": "employee"}
                    ],
                    "tenantId": "in",
                },
                "code": row.get("Name", ""),
                "jurisdictions": [
                    {
                        "hierarchy": "ADMIN",
                        "roles": [
                            {"code": "INSTALLATION_REPORT_PART_B_EDITOR", "name": "Installation Report Part B Editor"},
                            {"code": "INSTALLATION_REPORT_PART_A_REVIEWER", "name": "Installation Report Part A Reviewer"},
                            {"code": "EMPLOYEE", "name": "employee"}
                        ],
                        "boundaryType": "City",
                        "boundary": "in",
                        "furnishedRolesList": "INSTALLATION_REPORT_PART_B_EDITOR, INSTALLATION_REPORT_PART_A_REVIEWER, EMPLOYEE",
                        "tenantId": "in",
                    }
                ],
                "assignments": [
                    {
                        "fromDate": current_timestamp,
                        "toDate": "",
                        "isCurrentAssignment": True,
                        "department": "DEPT_1",
                        "designation": "DESIG_01"
                    }
                ],
                "serviceHistory": [],
                "education": [],
                "tests": [],
            }
        ],
    }

def get_staff_creation_payload(request_info:RequestInfo, user_uuid:str, parent_id:str):
    current_date = datetime.datetime.now()
    one_year_later = current_date.replace(year=current_date.year + 1)
    current_timestamp = int(time.mktime(current_date.timetuple()) * 1000)
    one_year_later_timestamp = int(time.mktime(one_year_later.timetuple()) * 1000)

    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "ProjectStaff":{
            "userId":user_uuid,
            "projectId":parent_id,
            "startDate": current_timestamp,
            "endDate": one_year_later_timestamp,
            "channel": "MOBILE",
            "isDeleted": False,
            "tenantId": "in"
        }
    }

def get_staff_search_payload(request_info:RequestInfo, user_uuid:str):
    return {
        "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
        "ProjectStaff":{
            "staffId": [user_uuid]
        }
    }

def safe_get(row, key, default=None):
    val = row.get(key, default)
    return default if pd.isna(val) else val


def _cell_str(val: Any) -> str:
    if pd.isna(val):
        return ""
    return str(val).strip()


def build_field_plan_facility_additional_details(
    row: Series,
    column_list: Optional[List[Dict[str, Any]]] = None,
    facility_type_column: Optional[str] = None,
    system_type_column: Optional[str] = None,
    total_system_capacity_column: Optional[str] = None,
    solution_design_type_column: Optional[str] = None,
    custom_solution_design_column: Optional[str] = None,
    custom_total_system_capacity_column: Optional[str] = None,
    rectification_site_column: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """
    Extract facility type + solar configuration values from an Excel row, resolved to their MDMS
    codes (via `column_list`, e.g. data-ingestion.FieldPlanFacilityIngestionSchema) rather than the
    Excel display label - falls back to the raw label if `column_list` isn't provided or the value
    isn't found in MDMS, same as facility_solar_config_validator's cross-field validation.
    The custom solution design / capacity columns are free text (no MDMS dropdown behind them),
    so they're carried through as-is when filled.
    """
    facility_type_name_to_code = _mdms_name_to_code_map(column_list or [], COLUMN_CODE_FACILITY_TYPE)
    system_type_name_to_code = _mdms_name_to_code_map(column_list or [], COLUMN_CODE_SYSTEM_TYPE)
    solution_design_name_to_code = _mdms_name_to_code_map(column_list or [], COLUMN_CODE_SOLUTION_DESIGN)
    total_capacity_name_to_code = _mdms_name_to_code_map(column_list or [], COLUMN_CODE_TOTAL_CAPACITY)

    details: Dict[str, Any] = {}
    if facility_type_column:
        facility_type = _cell_str(row.get(facility_type_column, ""))
        if facility_type:
            details["facilityType"] = resolve_display_to_code(facility_type, facility_type_name_to_code)
    if system_type_column:
        system_type = _cell_str(row.get(system_type_column, ""))
        if system_type:
            details["systemType"] = resolve_display_to_code(system_type, system_type_name_to_code)
    if solution_design_type_column:
        solution_design_type = _cell_str(row.get(solution_design_type_column, ""))
        if solution_design_type:
            details["solarSolutionDesignType"] = resolve_display_to_code(
                solution_design_type, solution_design_name_to_code
            )
    if total_system_capacity_column:
        capacity = _cell_str(row.get(total_system_capacity_column, ""))
        if capacity:
            details["totalSystemCapacity"] = resolve_display_to_code(capacity, total_capacity_name_to_code)
    if custom_solution_design_column:
        custom_solution_design = _cell_str(row.get(custom_solution_design_column, ""))
        if custom_solution_design:
            details["customSolarSolutionDesignType"] = custom_solution_design
    if custom_total_system_capacity_column:
        custom_total_system_capacity = _cell_str(row.get(custom_total_system_capacity_column, ""))
        if custom_total_system_capacity:
            details["customTotalSystemCapacity"] = custom_total_system_capacity
    if rectification_site_column:
        rectification_site = _cell_str(row.get(rectification_site_column, ""))
        if rectification_site:
            # enum-yes-no column - normalized to "Yes"/"No" like the template's yes/no rendering
            details["rectificationSite"] = (
                "Yes" if rectification_site.lower() in ("true", "yes", "1") else "No"
            )
    return details or None


def build_field_plan_facility_additional_fields(
    additional_details: Optional[Dict[str, Any]],
) -> Optional[Dict[str, Any]]:
    """Map flat additionalDetails to additionalFields (persisted in additional_details column)."""
    if not additional_details:
        return None
    fields = []
    if additional_details.get("facilityType"):
        fields.append({"key": "facilityType", "value": str(additional_details["facilityType"])})
    if additional_details.get("systemType"):
        fields.append({"key": "systemType", "value": str(additional_details["systemType"])})
    if additional_details.get("solarSolutionDesignType"):
        fields.append(
            {
                "key": "solarSolutionDesignType",
                "value": str(additional_details["solarSolutionDesignType"]),
            }
        )
    if additional_details.get("totalSystemCapacity"):
        fields.append(
            {"key": "totalSystemCapacity", "value": str(additional_details["totalSystemCapacity"])}
        )
    if additional_details.get("customSolarSolutionDesignType"):
        fields.append(
            {
                "key": "customSolarSolutionDesignType",
                "value": str(additional_details["customSolarSolutionDesignType"]),
            }
        )
    if additional_details.get("customTotalSystemCapacity"):
        fields.append(
            {
                "key": "customTotalSystemCapacity",
                "value": str(additional_details["customTotalSystemCapacity"]),
            }
        )
    if additional_details.get("rectificationSite"):
        fields.append(
            {"key": "rectificationSite", "value": str(additional_details["rectificationSite"])}
        )
    if not fields:
        return None
    return {
        "schema": "FieldPlanFacility",
        "version": 1,
        "fields": fields,
    }


# Maps a FieldPlanFacility additionalFields key to the facility_schema "code" path that
# format_facility_data_for_template reads from - mirrors the keys build_field_plan_facility_additional_fields
# writes, in reverse.
FIELD_PLAN_FACILITY_ADDITIONAL_FIELD_TO_SCHEMA_PATH = {
    "facilityType": "facility_type",
    "systemType": "system_type",
    "solarSolutionDesignType": "facility_details.solar_solution_design_type",
    "totalSystemCapacity": "total_system_capacity",
    "customSolarSolutionDesignType": "custom_solar_solution_design",
    "customTotalSystemCapacity": "custom_solar_system_capacity",
    "rectificationSite": "rectificationSite",
}


def apply_field_plan_facility_additional_fields(
    facility: Dict[str, Any],
    additional_fields: Optional[Dict[str, Any]],
) -> None:
    """
    Overlay a linked FieldPlanFacility's additionalFields codes (facilityType/systemType/
    solarSolutionDesignType/totalSystemCapacity/customSolarSolutionDesignType/
    customTotalSystemCapacity, as written by build_field_plan_facility_additional_fields
    when the facility was included in the installation plan) onto `facility`, in place, at the same
    schema-code paths format_facility_data_for_template already resolves code -> label from via
    facility_schema's mdms_values - so the Excel template shows the label, not the raw code.
    """
    if not additional_fields:
        return
    values_by_key = {
        field.get("key"): field.get("value")
        for field in additional_fields.get("fields") or []
        if field.get("key")
    }
    for field_key, schema_path in FIELD_PLAN_FACILITY_ADDITIONAL_FIELD_TO_SCHEMA_PATH.items():
        value = values_by_key.get(field_key)
        if not value:
            continue
        *parent_parts, leaf = schema_path.split(".")
        target = facility
        for part in parent_parts:
            target = target.setdefault(part, {})
        target[leaf] = value


def build_field_plan_facility_bulk_entry(
    row: Series,
    facility_id: str,
    column_list: Optional[List[Dict[str, Any]]] = None,
    facility_type_column: Optional[str] = None,
    system_type_column: Optional[str] = None,
    total_system_capacity_column: Optional[str] = None,
    solution_design_type_column: Optional[str] = None,
    custom_solution_design_column: Optional[str] = None,
    custom_total_system_capacity_column: Optional[str] = None,
    rectification_site_column: Optional[str] = None,
) -> Dict[str, Any]:
    additional_details = build_field_plan_facility_additional_details(
        row,
        column_list=column_list,
        facility_type_column=facility_type_column,
        system_type_column=system_type_column,
        total_system_capacity_column=total_system_capacity_column,
        solution_design_type_column=solution_design_type_column,
        custom_solution_design_column=custom_solution_design_column,
        custom_total_system_capacity_column=custom_total_system_capacity_column,
        rectification_site_column=rectification_site_column,
    )
    entry: Dict[str, Any] = {"facilityId": facility_id}
    additional_fields = build_field_plan_facility_additional_fields(additional_details)
    if additional_fields:
        entry["additionalFields"] = additional_fields
    return entry


def create_facility_payload(
        request_info: RequestInfo,
        row: Series,
        are_facilities_onm_ready: bool,
        facility_schema: List[Dict[str, Any]],
        vendor_code: Optional[str] = None,
):
    """One facility-service create payload for a sheet row.

    `vendor_code` is the organisation code already resolved from the vendor cell. When it isn't
    given, the cell is read as a bare code (templates whose vendor column holds codes). It goes on
    the facility itself; facility-service maps the facility to the vendor's Complaint Resolver and
    stamps the mapped-vendor label.
    """
    if vendor_code is None:
        vendor_column = find_vendor_column(row.index)
        vendor_code = cell_text(row.get(vendor_column)) if vendor_column else ""
    facility_type_name = safe_get(row, 'Type of HC (Mandatory)')
    facility_type_code = get_mdms_code_by_name(facility_schema, 'Type of HC', facility_type_name)

    facility_category_name = safe_get(row, 'Category of Facility (Mandatory)')
    facility_category_code = get_mdms_code_by_name(facility_schema, 'Category of Facility', facility_category_name)

    solar_solution_design_type_name = safe_get(row, 'Solution Design Type (Mandatory)')
    solar_solution_design_type_code = get_mdms_code_by_name(facility_schema, 'Solution Design Type', solar_solution_design_type_name)

    poc_username_hdr = next(
        (format_col_name(c) for c in facility_schema if c.get("code") == "facility_poc_username"),
        None,
    )

    facility_record = {
        'tenant_id': 'in',
        'facility_name': safe_get(row, 'Health Centre Name (Mandatory)'),
        'facility_type': facility_type_code,
        'facility_category': facility_category_code,
        'facility_ownership': safe_get(row, 'Ownership', 'GOVERNMENT'),
        'facility_region': safe_get(row, 'Region', 'RURAL'),
        'isActive': True,
        'blockBoundaryCode': safe_get(row, 'Boundary Code (Mandatory)'),
        'address': {
            'tenantId': 'in',
            'latitude': parse_coordinate(safe_get(row, 'Latitude')),
            'longitude': parse_coordinate(safe_get(row, 'Longitude')),
            'addressLine1': safe_get(row, 'Address'),
            'state': safe_get(row, 'State (Mandatory)'),
            'district': safe_get(row, 'District (Mandatory)'),
            'block': safe_get(row, 'Block (Mandatory)')
        },
        'facility_poc_name': safe_get(row, 'HC PoC Name (Mandatory)'),
        'facility_poc_phone': safe_get(row, 'HC PoC Contact number (Mandatory)'),
        'facility_poc_email': safe_get(row, 'HC PoC Email'),
        'facility_status': 'ACTIVE',
        'hfr_id': safe_get(row, 'HFR ID'),
        'nin_id': safe_get(row, 'NIN ID'),
        'isOnmReady': are_facilities_onm_ready,
        'vendor_code': vendor_code or None,
        'facility_details': {
            'solar_solution_design_type': solar_solution_design_type_code,
            'pocDesignation': safe_get(row, 'HC PoC Designation')
        }
    }
    if poc_username_hdr:
        facility_record['facility_poc_username'] = safe_get(row, poc_username_hdr)

    return {
        'RequestInfo': request_info.model_dump(by_alias=True, exclude_none=True),
        'facilities': [facility_record]
    }


def convert_response_to_facility(response: Dict[str, Any], role_type: str):
    return {
        "Country": "India",
        "State": response["address"]["state"],
        "District": response["address"]["district"],
        "Block": response["address"]["block"],
        "Boundary Code (Mandatory)": response["boundaryCode"],
        "Health Centre Name (Mandatory)": response["facility_name"],
        "Type of HC (Mandatory)": response["facility_type"],
        "HFR ID": response["facility_details"]["hfr_id"],
        "NIN ID": "",
        "Facility ID": response["facility_id"],
        "HC PoC Name (Mandatory)": response["facility_details"]["pocName"],
        "HC PoC Designation": "",
        "HC PoC Contact Number (Mandatory)": response["facility_details"]["pocContact"],
        "Latitude": response["address"]["latitude"],
        "Longitude": response["address"]["longitude"],
        "Address": (response["address"]["addressNumber"] or "") + " " + (response["address"]["addressLine1"] or "") + " " \
           + (response["address"]["addressLine2"] or "") + " " + (response["address"]["landmark"] or "") + " " \
           + (response["address"]["city"] or "") + " " + (response["address"]["pincode"] or ""),
        "Role": role_type,
        "Name": "",
        "Gender": "",
        "Phone Number": "",
        "Email Address": ""
    }

def create_project_payload(request_info: RequestInfo, row: Series):
    def to_epoch(date_str: str) -> int:
        try:
            dt = datetime.datetime.strptime(date_str.strip(), "%d/%m/%Y")
            return int(dt.timestamp() * 1000)
        except ValueError:
            raise ValueError(f"Date '{date_str}' is not in the format DD/MM/YYYY")
    return {
        'RequestInfo': request_info.model_dump(by_alias=True, exclude_none=True),
        'Projects': [
            {
                'tenantId': 'in',
                'name': safe_get(row, 'Project Name'),
                'projectType': safe_get(row, 'Project Type'),
                'projectSubType': safe_get(row, 'Project Sub Type'),
                'department': safe_get(row, 'Project Department'),
                'description': safe_get(row, 'Project Description'),
                'referenceID': safe_get(row, 'Project Reference ID'),
                'parent': safe_get(row, 'Parent Project ID'),
                'startDate': to_epoch(safe_get(row, 'Project Start Date (DD/MM/YYYY)')),
                'endDate': to_epoch(safe_get(row, 'Project End Date (DD/MM/YYYY)')),
                'address': {
                    'boundary': safe_get(row, 'Boundary Code'),
                    'boundaryType': safe_get(row, 'Boundary Type'),
                }
            }
        ],
        'isCascadingProjectDateUpdate': False,
        'apiOperation': 'CREATE'
    }


def get_mdms_code_by_name(schema_list: List[Dict[str, Any]], field_name: str, value: str) -> str:
    """
    From schema_list, finds the entry where `name` matches `field_name` and then returns the `code`
    of the mdms_value where `name` == value.

    Raises:
        ValueError: If the field_name or value is not found in the schema.
    """
    for schema in schema_list:
        if schema.get('name') == field_name:
            for item in schema.get('mdms_values', []):
                if item.get('name') == value:
                    return item.get('code')
            raise ValueError(f"Invalid value '{value}' for field '{field_name}' in MDMS schema.")

    raise ValueError(f"Field name '{field_name}' not found in MDMS schema.")

def get_expected_roles_for_staff() -> List[str]:
    return ["INSTALLATION_REPORT_PART_A_EDITOR", "EMPLOYEE"]

def get_expected_roles_for_supervisor() -> List[str]:
    return ["INSTALLATION_REPORT_PART_B_EDITOR", "INSTALLATION_REPORT_PART_A_REVIEWER", "EMPLOYEE"]

def check_role_mismatch_for_user_type(existing_user: Dict[str, Any], user_type: str) -> Dict[str, Any]:
    if user_type.lower() == "staff" or user_type.lower() == "field_staff":
        expected_roles = get_expected_roles_for_staff()
    elif user_type.lower() == "supervisor" or user_type.lower() == "field_supervisor":
        expected_roles = get_expected_roles_for_supervisor()
    else:
        return {
            "has_mismatch": False,
            "current_roles": [],
            "expected_roles": [],
            "mismatch_details": f"Unknown user type: {user_type}"
        }

    # Extract current roles from user data
    current_roles = []
    user_data = existing_user.get("user", {})
    roles = user_data.get("roles", [])

    for role in roles:
        role_code = role.get("code", "")
        if role_code:
            current_roles.append(role_code)

    # Check for mismatches
    missing_roles = []
    unexpected_roles = []

    for expected_role in expected_roles:
        if expected_role not in current_roles:
            missing_roles.append(expected_role)

    for current_role in current_roles:
        if current_role not in expected_roles:
            unexpected_roles.append(current_role)

    has_mismatch = bool(missing_roles or unexpected_roles)

    mismatch_details = ""
    if has_mismatch:
        if missing_roles:
            mismatch_details += f"Missing roles: {', '.join(missing_roles)}. "
        if unexpected_roles:
            mismatch_details += f"Unexpected roles: {', '.join(unexpected_roles)}."

    return {
        "has_mismatch": has_mismatch,
        "current_roles": current_roles,
        "expected_roles": expected_roles,
        "mismatch_details": mismatch_details.strip()
    }

def get_incident_request_info():
    return {
        "apiId": "Rainmaker",
        "authToken": "222d0cf6-07c2-4d90-8a71-0292c200ae74",
        "userInfo": {
            "id": 1863,
            "userName": "8974350748",
            "salutation": None,
            "name": "Tingpai S",
            "gender": "MALE",
            "mobileNumber": "8974350748",
            "emailId": None,
            "altContactNumber": None,
            "pan": None,
            "aadhaarNumber": None,
            "permanentAddress": None,
            "permanentCity": None,
            "permanentPinCode": None,
            "correspondenceAddress": None,
            "correspondenceCity": None,
            "correspondencePinCode": None,
            "alternatemobilenumber": None,
            "active": True,
            "locale": None,
            "type": "EMPLOYEE",
            "accountLocked": False,
            "accountLockedDate": 0,
            "fatherOrHusbandName": "Mathihalli",
            "relationship": "FATHER",
            "signature": None,
            "bloodGroup": None,
            "photo": None,
            "identificationMark": None,
            "createdBy": 0,
            "lastModifiedBy": 24226,
            "tenantId": "nl",
            "roles": [
                {
                    "code": "SUPERUSER",
                    "name": "Super User",
                    "tenantId": "nl"
                },
                {
                    "code": "EMPLOYEE",
                    "name": "Employee",
                    "tenantId": "nl"
                },
                {
                    "code": "COMPLAINANT",
                    "name": "Complainant",
                    "tenantId": "nl"
                },
                {
                    "code": "COMPLAINT_FACILITATOR_2",
                    "name": "Complaint facilitator 2",
                    "tenantId": "nl"
                },
                {
                    "code": "COMPLAINT_ASSESSOR",
                    "name": "Complaint Assessor",
                    "tenantId": "nl"
                }
            ],
            "uuid": "8acc5b7b-4dcb-497a-ad08-5eef4f53442c",
            "createdDate": "17-04-2025 23:19:29",
            "lastModifiedDate": "04-07-2025 01:30:31",
            "dob": "1994-02-08",
            "pwdExpiryDate": "16-07-2025 23:19:29"
        },
        "msgId": "1751897062350|en_IN",
        "plainAccessRequest": {}
    }


def create_update_payload(search_response: dict, update_data: dict) -> dict:
    wrappers = search_response.get("IncidentWrappers") or []
    if not wrappers:
        raise ValueError("Incident not found in search response (empty IncidentWrappers).")
    incident_wrapper = wrappers[0]
    incident = incident_wrapper.get("incident", {})
    workflow = incident_wrapper.get("workflow", {})
    filed_date = incident.get("filedDate")

    if pd.isna(filed_date) or int(filed_date) == 0:
        formatted_date = ""
    else :
        dt = datetime.fromtimestamp(int(filed_date) / 1000)
        formatted_date = dt.strftime("%d/%m/%Y")



    request_info = get_incident_request_info()

    original_type = incident.get('incidentType', '')
    original_subtype = incident.get('incidentSubType', '')

    details = {
        "CS_COMPLAINT_DETAILS_TICKET_NO": incident.get("incidentId"),
        "CS_COMPLAINT_DETAILS_APPLICATION_STATUS": f"CS_COMMON_{incident.get('applicationStatus')}",
        "CS_ADDCOMPLAINT_TICKET_TYPE": f"SERVICEDEFS.{original_type.upper()}",
        "CS_ADDCOMPLAINT_TICKET_SUB_TYPE": f"SERVICEDEFS.{original_subtype.upper()}",
        "CS_ADDCOMPLAINT_SYSTEM_FUNCTIONAL": update_data.get("systemFunctional"),
        "CS_ADDCOMPLAINT_DISTRICT": incident.get("district", ""),
        "CS_ADDCOMPLAINT_BLOCK": incident.get("block", ""),
        "CS_ADDCOMPLAINT_HEALTH_CARE_CENTRE": incident.get("tenantId", ""),
        "CS_COMPLAINT_COMMENTS": incident.get("comments", ""),
        "CS_ADDCOMPLAINT_HEALTH_CARE_SUB_TYPE": incident.get("phcSubType", ""),
        "CS_COMPLAINT_FILED_DATE": formatted_date
    }
    systemFunctional = update_data.get("systemFunctional")
    incident["systemFunctional"] = systemFunctional

    audit = {
        "details": incident.get("auditDetails", {}),
        "incidentType": original_subtype
    }

    return {
        "details": details,
        "workflow": workflow,
        "incident": incident,
        "audit": audit,
        "RequestInfo": request_info
    }


def build_localization_reverse_map(messages: List[Dict[str, Any]]) -> Dict[str, List[str]]:
    """
    Build a reverse map from normalized localization message → list of localization codes.
    Only includes codes starting with "Boundary_".
    """
    reverse_map: Dict[str, List[str]] = {}
    for m in messages:
        code = (m.get("code") or "").strip()
        message = (m.get("message") or "").strip()
        if code.startswith("Boundary_") and message:
            key = message.lower().strip().replace(" ", "")
            if key not in reverse_map:
                reverse_map[key] = []
            reverse_map[key].append(code)
    return reverse_map


def resolve_boundary_code(
    state: str,
    district: str,
    block: str,
    reverse_map: Dict[str, List[str]],
) -> tuple:
    """
    Resolve a full boundary code from State/District/Block using
    the localization reverse map.

    Returns (boundary_code, error_message).
    If successful, error_message is None.
    """
    country = "India"

    # --- State ---
    state_normalized = state.strip().lower().replace(" ", "") if state else ""
    if not state_normalized or state_normalized == "nan":
        return None, "State is not provided"

    state_candidates = reverse_map.get(state_normalized, [])
    if not state_candidates:
        return None, f"Boundary code for State '{state}' not found"

    state_prefix = f"Boundary_{country}_"
    state_matches = [c for c in state_candidates if c.startswith(state_prefix) and '_' not in c[len(state_prefix):]]
    if not state_matches:
        return None, f"Boundary code for State '{state}' not found"
    if len(state_matches) > 1:
        return None, f"Boundary code for State '{state}' not found, multiple matches: {state_matches}"

    state_boundary = state_matches[0].replace("Boundary_", "", 1)

    # --- District ---
    district_normalized = district.strip().lower().replace(" ", "") if district else ""
    if not district_normalized or district_normalized == "nan":
        return None, "District is not provided"

    district_candidates = reverse_map.get(district_normalized, [])
    if not district_candidates:
        return None, f"Boundary code for District '{district}' not found"

    district_prefix = f"Boundary_{state_boundary}_"
    district_matches = [c for c in district_candidates if c.startswith(district_prefix) and '_' not in c[len(district_prefix):]]
    if not district_matches:
        return None, f"Boundary code for District '{district}' under State '{state}' not found"
    if len(district_matches) > 1:
        return None, f"Boundary code for District '{district}' under State '{state}' not found, multiple matches: {district_matches}"

    district_boundary = district_matches[0].replace("Boundary_", "", 1)

    # --- Block ---
    block_normalized = block.strip().lower().replace(" ", "") if block else ""
    if not block_normalized or block_normalized == "nan":
        return None, "Block is not provided"

    block_candidates = reverse_map.get(block_normalized, [])
    if not block_candidates:
        return None, f"Boundary code for Block '{block}' not found"

    block_prefix = f"Boundary_{district_boundary}_"
    block_matches = [c for c in block_candidates if c.startswith(block_prefix) and '_' not in c[len(block_prefix):]]
    if not block_matches:
        return None, f"Boundary code for Block '{block}' under District '{district}' not found"
    if len(block_matches) > 1:
        return None, f"Boundary code for Block '{block}' under District '{district}' not found, multiple matches: {block_matches}"

    block_boundary = block_matches[0].replace("Boundary_", "", 1)

    return block_boundary, None


def resolve_boundary_codes_for_dataframe(
    df: "pd.DataFrame",
    localization_service_url: str,
    boundary_code_column: str = "Boundary Code (Mandatory)",
    logger=None,
) -> "pd.DataFrame":
    """
    Resolve boundary codes from State/District/Block columns for every row
    in the DataFrame. Populates `boundary_code_column` with the resolved code.
    Rows that fail resolution get status='FAILED' and the error in 'error'.
    """
    if boundary_code_column not in df.columns:
        df[boundary_code_column] = ''

    reverse_map = {}
    if localization_service_url:
        try:
            from app.utils.localization_service_client import LocalizationServiceClient
            loc_client = LocalizationServiceClient(localization_service_url)
            loc_response = loc_client.search_messages(
                tenant_id="in",
                locale="en_IN",
                module="rainmaker-in",
            )
            messages = loc_response.get("messages", [])
            if logger:
                logger.info(f"Localization service returned {len(messages)} messages for boundary resolution")
            reverse_map = build_localization_reverse_map(messages)
            if logger:
                logger.info(f"Built reverse map with {len(reverse_map)} entries")
        except Exception as e:
            if logger:
                logger.error(f"Error fetching localizations for boundary resolution: {e}", exc_info=True)
    else:
        if logger:
            logger.warning("localization_service_url is not set; boundary code resolution will be skipped")

    if logger:
        logger.info(f"DataFrame columns: {list(df.columns)}")

    for index, row in df.iterrows():
        raw_code = row.get(boundary_code_column, '')
        existing_code = '' if pd.isna(raw_code) else str(raw_code).strip()
        if existing_code:
            continue

        state_col = 'State (Mandatory)' if 'State (Mandatory)' in df.columns else 'State'
        district_col = 'District (Mandatory)' if 'District (Mandatory)' in df.columns else 'District'
        block_col = 'Block (Mandatory)' if 'Block (Mandatory)' in df.columns else 'Block'

        raw_state = row.get(state_col, '')
        raw_district = row.get(district_col, '')
        raw_block = row.get(block_col, '')
        state_val = '' if pd.isna(raw_state) else str(raw_state).strip()
        district_val = '' if pd.isna(raw_district) else str(raw_district).strip()
        block_val = '' if pd.isna(raw_block) else str(raw_block).strip()

        if not reverse_map:
            df.at[index, 'status'] = 'FAILED'
            df.at[index, 'error'] = 'Localization service unavailable; cannot resolve boundary code'
            continue

        boundary_code, error = resolve_boundary_code(
            state=state_val,
            district=district_val,
            block=block_val,
            reverse_map=reverse_map,
        )
        if error:
            df.at[index, 'status'] = 'FAILED'
            df.at[index, 'error'] = error
        else:
            df.at[index, boundary_code_column] = boundary_code

    return df


def resolve_new_row_boundary_codes(
    df: "pd.DataFrame",
    localization_service_url: str,
    boundary_code_column: str = "Boundary Code (Mandatory)",
    logger=None,
) -> "pd.DataFrame":
    """resolve_boundary_codes_for_dataframe for the rows that add a facility (no Facility Id).

    Rows of existing facilities are left alone: they are never created, and failing one because
    its block's name no longer resolves would hold up the whole upload. `df` must already have
    its status and error columns. A sheet still carrying Boundary Code (a template downloaded
    before State/District/Block) keeps its codes, since filled codes are not re-resolved.
    """
    if boundary_code_column not in df.columns:
        df[boundary_code_column] = ''
    df[boundary_code_column] = df[boundary_code_column].astype(object)
    if df.empty:
        return df
    facility_ids = df["Facility Id"] if "Facility Id" in df.columns else pd.Series('', index=df.index)
    new_rows = facility_ids.isna() | (facility_ids.astype(str).str.strip() == '')
    # A spare template row left empty adds nothing, so it has no block to name.
    content = df.drop(columns=[c for c in (boundary_code_column, 'status', 'error') if c in df.columns])
    new_rows &= content.apply(
        lambda row: any(str(value).strip() for value in row if not pd.isna(value)), axis=1
    ).astype(bool)
    if not new_rows.any():
        return df
    resolved = resolve_boundary_codes_for_dataframe(
        df.loc[new_rows].copy(), localization_service_url, boundary_code_column, logger
    )
    for column in (boundary_code_column, 'status', 'error'):
        df.loc[new_rows, column] = resolved[column]
    return df