import json
from datetime import datetime
from typing import Optional, List, Dict
import psycopg2

import pandas as pd
from PIL import ImageDraw, Image, ImageFont
from fastapi import APIRouter, Form, HTTPException, Depends, Body
from fastapi.responses import FileResponse
from fastapi import BackgroundTasks
from openpyxl.reader.excel import load_workbook
from openpyxl.styles import Protection, PatternFill
from openpyxl.utils import get_column_letter

from app.core.logging import AppLogger
from app.decorators.rbac_validator import get_authorized_request_info, get_caller_scope
from app.ingest.facility_template_service import FacilityTemplateService
from app.ingest.project_service import ProjectService
from app.utils.excel_utils import write_boundary_template
from app.schemas.boundary import (
    Boundary, flatten_boundaries, flatten_boundary_codes, select_boundaries_by_codes,
)
from app.utils.amc_scheduler_service_client import AMCSchedulerServiceClient
from app.utils.convertor import request_info_from_json, apply_field_plan_facility_additional_fields
from app.utils.excel_utils import add_dropdowns_to_excel, autofit_columns, lock_prefilled_rows_in_excel, \
    lock_excel_columns
from app.utils.facility_service_client import FacilityServiceClient
from app.utils.geography_scope import geography_scope_codes, is_within_scope, scope_position
from app.utils.fieldplan_activity_service_client import FieldPlanActivityServiceClient
from app.utils.assessment_service_client import AssessmentServiceClient
from app.utils.assessment_fieldplan_handoff import (
    fetch_eligible_assessment_facilities,
    merge_eligible_facilities_into_list,
    restrict_to_eligible_and_linked_facilities,
)
from app.utils.fieldplan_service_client import FieldPlanServiceClient
from app.utils.fieldplan_facility_removal import remove_facility_from_fieldplan
from app.utils.file_utils import create_temp_file, cleanup_temp_file
from app.utils.mdms_client import MDMSClient
from app.utils.assessment_questionnaire import (
    CATEGORY_ASSESSMENT_FORM_SCHEMA,
    QUESTIONNAIRE_HEADERS,
    QUESTIONNAIRE_PAYLOAD_KEYS,
    load_questionnaire_options,
)
from app.utils.project_category import resolve_project_category, filter_facilities_by_category
from app.utils.project_service_client import ProjectServiceClient
import os, tempfile, zipfile, qrcode, shutil

router = APIRouter()
logger = AppLogger().get_logger()

from dotenv import load_dotenv

load_dotenv()
mdms_url = os.getenv("MDMS_URL")
project_service_url = os.getenv("PROJECT_SERVICE_URL")
facility_service_url = os.getenv("FACILITY_SERVICE_URL")
fieldPlan_service_url = os.getenv("FIELDPLAN_SERVICE_URL")
fieldPlan_activity_service_url = os.getenv("FIELDPLAN_ACTIVITY_SERVICE_URL")
amc_scheduler_service_url = os.getenv("AMC_SCHEDULER_SERVICE_URL")
DEFAULT_AMC_ASSET_TYPES = ["INVERTER", "PANEL", "BATTERY"]
# Only an ACTIVE AMC configuration blocks creating another one for the same facility + project.
AMC_ACTIVE_STATUS = "ACTIVE"
DB_CONFIG = {
    "host": os.getenv("DB_HOST"),
    "port": int(os.getenv("DB_PORT", 5432)),
    "database": os.getenv("DB_NAME"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD")
}


def _extract_facility_boundary_code(facility: dict) -> str:
    for key in ("boundary_code", "boundaryCode"):
        val = facility.get(key)
        if val:
            return str(val).strip()
    for nested_key in ("facility_details", "facilityDetails", "address"):
        nested = facility.get(nested_key)
        if isinstance(nested, dict):
            for key in ("boundary_code", "boundaryCode"):
                val = nested.get(key)
                if val:
                    return str(val).strip()
    return ""


def _resolve_template_boundary_list(
        facility_service: FacilityTemplateService,
        request_info,
        boundary_data: dict,
        facilities: List[dict],
) -> List[Boundary]:
    """
    BoundaryCodes sheet data. Uses request boundary_data when provided;
    otherwise derives rows from project facility boundary codes, or falls back
    to the boundary service catalog (same as facilityIngestion).
    """
    boundary_list = flatten_boundaries(boundary_data or {})
    if boundary_list:
        return boundary_list

    facility_boundary_codes = {
        _extract_facility_boundary_code(f) for f in facilities
    }
    facility_boundary_codes.discard("")

    try:
        all_boundaries = facility_service.get_all_boundaries(request_info)
    except Exception as e:
        logger.warning(f"Could not load boundaries for template: {e}")
        return []

    if facility_boundary_codes:
        filtered = [b for b in all_boundaries if b.code in facility_boundary_codes]
        if filtered:
            logger.info(
                f"Boundary sheet populated with {len(filtered)} rows from project facility boundary codes"
            )
            return filtered

    logger.info(f"Boundary sheet populated with {len(all_boundaries)} rows from boundary service")
    return all_boundaries


def _normalize_template_facility_id(val) -> str:
    if val is None:
        return ""
    if isinstance(val, bool):
        return str(val).strip()
    if isinstance(val, int):
        return str(val)
    if isinstance(val, float):
        if val.is_integer():
            return str(int(val))
        return str(val).strip()
    text = str(val).strip()
    if not text or text.lower() == "nan":
        return ""
    if text.endswith(".0") and text[:-2].replace("-", "", 1).isdigit():
        return text[:-2]
    return text


def _append_excluded_facilities_sheet(output_path: str, excluded_rows: List[dict]) -> None:
    from app.utils.file_utils import create_excel_data_writer

    df = pd.DataFrame(excluded_rows, columns=["Facility Id", "Facility Name", "Exclusion Reason"])
    writer = create_excel_data_writer(output_path, "ExcludedFacilities")
    writer.write_data(df)
    autofit_columns(output_path, "ExcludedFacilities", auto_fit=True)


@router.post('/facilityIngestionTemplateWithData',
            summary='Generate facility ingestion template Excel file with schema, already present data and boundary codes',
            response_description="Returns Excel template with facility schema, facility data and boundary codes")
async def get_facility_ingestion_template_with_data(
        background_tasks: BackgroundTasks,
        facility_service: FacilityTemplateService = Depends(),
    payload: dict = Body(..., description="Payload object")
):
    logger.trace("Starting facility ingestion template generation with data")
    request_info = request_info_from_json(payload.get("RequestInfo", {}))
    boundary_data = payload.get("boundary_data", {})
    project_id = payload.get("project_id")
    logger.info(f"Generating facility ingestion template: project_id={project_id}, boundaries={len(boundary_data) if boundary_data else 0}")
    
    mdms_client = MDMSClient(mdms_url)
    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"facility_ingestion_template_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")
        logger.debug(f"Created temporary file: {output_file_path}")
        
        try:
            logger.info("Fetching facility schema from MDMS")
            facility_schema = mdms_client.get_column_definitions_with_metadata(request_info, 'data-ingestion.FacilityIngestionSchema')
            logger.debug(f"Retrieved facility schema with {len(facility_schema) if facility_schema else 0} columns")
            
            logger.info("Flattening boundary data")
            boundary_list: List[Boundary] = flatten_boundaries(boundary_data)
            logger.debug(f"Flattened {len(boundary_list)} boundaries")
        except Exception as e:
            logger.error(f"Error fetching data from external services: {e}", exc_info=True)
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=502, detail=f"External service error: {str(e)}")

        logger.info("Fetching facilities by boundary codes")
        all_facilities = []
        if facility_service_url and boundary_list:
            facility_client = FacilityServiceClient(facility_service_url)

            # Deduplicate boundaries by code to avoid redundant calls
            unique_boundaries = {}
            for boundary in boundary_list:
                if boundary.code and boundary.code not in unique_boundaries:
                    unique_boundaries[boundary.code] = boundary
            unique_boundary_list = list(unique_boundaries.values())

            logger.info(f"Total unique boundary codes for facility search: {len(unique_boundary_list)}")

            # Use bulk facility search by boundary codes to reduce number of API calls
            boundary_codes = [b.code for b in unique_boundary_list if b.code]
            try:
                if boundary_codes:
                    bulk_result = facility_client.bulk_search_facility_with_boundary(
                        request_info=request_info,
                        tenant_ids=["in"],
                        block_codes=boundary_codes,
                        limit=max(len(boundary_codes) * 50, 50),
                        send_non_paginated_response=True,
                        # Newest centres first. facility-service otherwise sorts by `updated_at
                        # DESC`, which places a row by when it was last touched rather than when
                        # it was added -- so a newly ingested district landed in the middle of
                        # the sheet, below older centres that happened to be edited since.
                        sort_by="created_at",
                        sort_order="desc",
                    )
                    facilities = bulk_result.get("facilities", []) or []
                    all_facilities.extend(facilities)
                    logger.info(
                        f"Fetched {len(facilities)} facilities from bulk facility search for "
                        f"{len(boundary_codes)} boundary codes"
                    )
            except Exception as e:
                logger.error(
                    f"Error fetching facilities via bulk boundary facility search: {e}",
                    exc_info=True,
                )

        # Fetch project-linked facilities if project_id is provided
        logger.info(f"Fetching project-linked facilities: project_id={project_id}")
        project_linked_facility_ids = set()
        project_facilities_data = []
        if project_id and project_service_url:
            try:
                project_client = ProjectServiceClient(project_service_url)
                project_facilities_response = project_client.search_project_facility(request_info, project_id)
                project_facilities = project_facilities_response.get("ProjectFacilities", [])
                project_linked_facility_ids = {pf.get("facilityId") for pf in project_facilities if pf.get("facilityId")}
                logger.info(f"Found {len(project_linked_facility_ids)} facilities linked to project {project_id}")
                logger.debug(f"Project facility IDs: {list(project_linked_facility_ids)[:10]}...")  # Log first 10 IDs

                # Optimization: avoid redundant facility-service calls for facilities
                # that are already present from boundary-based search, and fetch the
                # remaining project facilities via bulk search.
                existing_boundary_facility_ids = {f.get("facility_id") for f in all_facilities}
                project_facilities_to_fetch = [
                    pf for pf in project_facilities
                    if pf.get("facilityId") and pf.get("facilityId") not in existing_boundary_facility_ids
                ]

                logger.info(
                    f"Project facilities total={len(project_facilities)}, "
                    f"already_in_boundaries={len(existing_boundary_facility_ids)}, "
                    f"to_fetch_from_facility_service={len(project_facilities_to_fetch)}"
                )

                if facility_service_url and project_facilities_to_fetch:
                    facility_ids_to_fetch = [
                        pf.get("facilityId")
                        for pf in project_facilities_to_fetch
                        if pf.get("facilityId")
                    ]
                    try:
                        if facility_ids_to_fetch:
                            bulk_result = facility_client.bulk_search_facility(
                                request_info=request_info,
                                tenant_ids=["in"],
                                facility_ids=facility_ids_to_fetch,
                                limit=max(len(facility_ids_to_fetch), 50),
                                send_non_paginated_response=True,
                            )
                            facilities = bulk_result.get("facilities", []) or []
                            project_facilities_data.extend(facilities)
                            logger.info(
                                f"Fetched {len(facilities)} facilities from bulk facility search for project {project_id}"
                            )
                    except Exception as e:
                        logger.error(
                            f"Error fetching project facilities via bulk facility search: {e}",
                            exc_info=True,
                        )

            except Exception as e:
                logger.error(f"Error fetching project facilities: {e}")
                # Continue without project facility data if there's an error

        # Resolve the project's facility category (HEALTH/ANGANWADI) from its projectType,
        # so only facilities of that category are offered for selection (existing links stay visible).
        project_category = None
        if project_id and project_service_url:
            project_category = resolve_project_category(
                ProjectServiceClient(project_service_url), request_info, project_id
            )
            logger.info(f"Resolved project category for project {project_id}: {project_category}")

        # Combine boundary facilities with project facilities (avoid duplicates)
        # Only include project facilities that belong to the current boundary codes
        existing_facility_ids = {f.get('facility_id') for f in all_facilities}
        valid_boundary_codes = {boundary.code for boundary in boundary_list}
        
        for pf_facility in project_facilities_data:
            facility_id = pf_facility.get('facility_id')
            facility_boundary_code = pf_facility.get('boundary_code') or pf_facility.get('boundaryCode')
            
            # Only add if not already present and belongs to current boundary codes
            if (facility_id not in existing_facility_ids and 
                facility_boundary_code in valid_boundary_codes):
                all_facilities.append(pf_facility)
                logger.info(f"Added project facility {facility_id} to template (boundary: {facility_boundary_code})")
            elif facility_boundary_code not in valid_boundary_codes:
                logger.info(f"Skipped project facility {facility_id} - boundary code {facility_boundary_code} not in current boundary list")

        logger.info(f"Total facilities in template: {len(all_facilities)} (boundary: {len(existing_facility_ids)}, project: {len(project_facilities_data)})")

        # Mark facilities as included in project if they are already linked
        logger.info("Marking facilities with project inclusion status")
        if project_id:
            linked_count = 0
            for facility in all_facilities:
                facility_id = facility.get("facility_id")
                if facility_id in project_linked_facility_ids:
                    facility["include_in_project"] = "Yes"
                    linked_count += 1
                    logger.trace(f"Facility {facility_id} is linked to project - marking as Yes")
                else:
                    facility["include_in_project"] = "No"
                    logger.trace(f"Facility {facility_id} is NOT linked to project - marking as No")
            logger.debug(f"Marked {linked_count} facilities as linked to project")
        else:
            # If no project_id provided, set all facilities to "No"
            logger.debug("No project_id provided - marking all facilities as No")
            for facility in all_facilities:
                facility["include_in_project"] = "No"

        all_facilities = filter_facilities_by_category(all_facilities, project_category, project_linked_facility_ids)
        logger.info(f"Facilities after category filter ({project_category}): {len(all_facilities)}")

        try:
            logger.info("Generating template file with facility data")
            facility_service.generate_template_file_with_data(
                output_path=output_file_path,
                facility_schema=facility_schema,
                boundary_list=boundary_list,
                facility_data=all_facilities,
                type="project",
                extra_append_rows=200,
                optimize_for_performance=True
            )
            logger.info(f"Successfully created facility ingestion template: {output_filename}")
            logger.debug(f"Template file path: {output_file_path}")
        except Exception as e:
            logger.error(f"Error generating template file: {e}", exc_info=True)
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")
        background_tasks.add_task(cleanup_temp_file, output_file_path)
        logger.info(f"Template generation completed successfully: {output_filename}")
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        logger.error(f"Unhandled error in get_facility_ingestion_template: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")


@router.post('/boundaryIngestionTemplate',
             summary='Generate empty boundary ingestion template Excel file',
             response_description="Returns an empty Excel template for boundary ingestion")
async def get_boundary_ingestion_template(
        background_tasks: BackgroundTasks,
        payload: dict = Body(..., description="Payload object")
):
    """
    Generate an empty boundary ingestion template with the required columns.
    Sheet name: 'Boundary Data'
    Columns: one per data-ingestion.BoundaryIngestionSchema column, in the schema's order -
    Country, State, District, Block and the LGD code columns. A column whose pattern is a plain
    choice list (LGD Block Tier) gets those choices as a dropdown.
    """
    output_file_path = None
    request_info = request_info_from_json(payload.get("RequestInfo", {}))

    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"boundary_ingestion_template_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")

        try:
            boundary_schema = MDMSClient(mdms_url).fetch_boundary_schema(request_info)
            schema_columns = boundary_schema.mdms[0].data.columns
        except Exception as e:
            logger.error(f"Error fetching BoundaryIngestionSchema from MDMS: {e}")
            raise HTTPException(status_code=502, detail=f"External service error: {str(e)}")
        write_boundary_template(output_file_path, schema_columns)

        logger.info(f"Successfully created boundary ingestion template at {output_file_path}")

        background_tasks.add_task(cleanup_temp_file, output_file_path)
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except Exception as e:
        logger.error(f"Unhandled error in get_boundary_ingestion_template: {e}")
        if output_file_path:
            cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")


@router.post('/fieldplanFacilityIngestionTemplate',
            summary='Generate facility ingestion template Excel file with schema, already present data and boundary codes',
            response_description="Returns Excel template with facility schema, facility data and boundary codes")
async def get_facility_ingestion_template_with_data(
        background_tasks: BackgroundTasks,
        facility_service: FacilityTemplateService = Depends(),
    payload: dict = Body(..., description="Payload object")
):
    request_info = request_info_from_json(payload.get("RequestInfo", {}))
    # RequestInfo = request_info_from_json(payload.get("RequestInfo", {}))
    boundary_data = payload.get("boundary_data", {})
    fieldplan_id = payload.get("fieldplan_id")
    project_id = payload.get("project_id")
    tenant_id = payload.get("tenantId", "in")
    assessment_client = (
        AssessmentServiceClient(fieldPlan_service_url) if fieldPlan_service_url else None
    )

    mdms_client = MDMSClient(mdms_url)
    fieldplan_activity_client = FieldPlanActivityServiceClient(fieldPlan_activity_service_url)
    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"facility_ingestion_template_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")
        try:
            facility_schema = mdms_client.get_column_definitions_with_metadata(request_info, 'data-ingestion.FieldPlanFacilityIngestionSchema')
            boundary_list: List[Boundary] = flatten_boundaries(boundary_data)
        except Exception as e:
            logger.error(f"Error fetching data from external services: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=502, detail=f"External service error: {str(e)}")

        # Get all project-linked facilities
        project_client = ProjectServiceClient(project_service_url)
        project_facilities_response = project_client.search_project_facility(request_info, project_id)
        project_facilities = project_facilities_response.get("ProjectFacilities", [])
        project_linked_facility_ids = {pf.get("facilityId") for pf in project_facilities if pf.get("facilityId")}
        logger.info(f"Found {len(project_linked_facility_ids)} facilities currently linked to project {project_id}")

        # Resolve the project's facility category (HEALTH/ANGANWADI) from its projectType via MDMS,
        # so only facilities of that category are offered for selection (existing links stay visible).
        project_category = resolve_project_category(project_client, request_info, project_id)
        logger.info(f"Resolved project category for project {project_id}: {project_category}")

        all_facilities = []
        facility_client = FacilityServiceClient(facility_service_url) if facility_service_url else None
        if facility_client and project_linked_facility_ids and boundary_list:
            boundary_codes = [b.code for b in boundary_list if b.code]
            try:
                boundary_bulk_result = facility_client.bulk_search_facility_with_boundary(
                    request_info=request_info,
                    tenant_ids=["in"],
                    block_codes=boundary_codes,
                    limit=max(len(boundary_codes) * 50, 50),
                    send_non_paginated_response=True,
                )
                boundary_facilities = boundary_bulk_result.get("facilities", []) or []
                all_facilities = [
                    f for f in boundary_facilities
                    if f.get("facility_id") in project_linked_facility_ids
                ]
            except Exception as e:
                logger.error(f"Error fetching boundary facilities in bulk: {e}", exc_info=True)

        # Fetch installation-plan-linked facilities if fieldplan_id is provided
        fieldplan_linked_facility_ids = set()
        fieldplan_facilities_data = []
        fieldplan_facility_by_id = {}
        if fieldplan_id and fieldPlan_service_url:
            try:
                fieldplan_client = FieldPlanServiceClient(fieldPlan_service_url)
                fieldplan_facilities_response = fieldplan_client.search_fieldplan_facility(request_info, fieldplan_id)
                fieldplan_facilities = fieldplan_facilities_response.get("FieldPlanFacilities", [])
                fieldplan_linked_facility_ids = {pf.get("facilityId") for pf in fieldplan_facilities if
                                               pf.get("facilityId")}
                fieldplan_facility_by_id = {
                    pf.get("facilityId"): pf for pf in fieldplan_facilities if pf.get("facilityId")
                }
                logger.info(
                    f"Found {len(fieldplan_linked_facility_ids)} facilities linked to installation plan {fieldplan_id}")

                # Fetch all installation-plan-linked facility details in one bulk call
                if facility_client and fieldplan_linked_facility_ids:
                    facility_ids = list(fieldplan_linked_facility_ids)
                    try:
                        facilities_bulk_result = facility_client.bulk_search_facility(
                            request_info=request_info,
                            tenant_ids=["in"],
                            facility_ids=facility_ids,
                            limit=max(len(facility_ids), 50),
                            send_non_paginated_response=True,
                        )
                        fieldplan_facilities_data.extend(facilities_bulk_result.get("facilities", []) or [])
                    except Exception as e:
                        logger.error(f"Error bulk fetching installation plan facilities: {e}")

            except Exception as e:
                logger.error(f"Error fetching installation plan facilities: {e}")
                # Continue without installation plan facility data if there's an error

        # Combine boundary facilities with installation plan facilities (avoid duplicates)
        # Only include installation plan facilities that belong to the current boundary codes
        existing_facility_ids = {f.get('facility_id') for f in all_facilities}
        valid_boundary_codes = {boundary.code for boundary in boundary_list}

        for pf_facility in fieldplan_facilities_data:
            facility_id = pf_facility.get('facility_id')
            facility_boundary_code = pf_facility.get('boundary_code') or pf_facility.get('boundaryCode')

            # Only add if not already present and belongs to current boundary codes
            if (facility_id not in existing_facility_ids and facility_id in project_linked_facility_ids and facility_boundary_code in valid_boundary_codes):
                all_facilities.append(pf_facility)
                logger.info(
                    f"Added installation plan facility {facility_id} to template (boundary: {facility_boundary_code})")
            elif (facility_id not in project_linked_facility_ids): # In case the facility is no longer mapped to project, so unlink the facility
                fieldPlan_facility_data = next(
                    (pf for pf in fieldplan_facilities if pf.get("facilityId") == facility_id),
                    None)
                # Left linked (and out of the template) once its installation has started - the
                # same rule the upload applies; a refusal must not fail the template download.
                try:
                    removed, removal_status = remove_facility_from_fieldplan(
                        request_info=request_info,
                        fieldplan_client=fieldplan_client,
                        fieldplan_activity_client=fieldplan_activity_client,
                        fieldplan_id=fieldplan_id,
                        facility_id=facility_id,
                        fieldplan_facility_data=fieldPlan_facility_data,
                    )
                    if not removed:
                        logger.warning(f"Facility {facility_id} no longer on the project but kept on installation plan {fieldplan_id}: {removal_status}")
                except Exception as e:
                    logger.error(f"Error unlinking facility {facility_id} from installation plan {fieldplan_id}: {e}", exc_info=True)
            elif facility_boundary_code not in valid_boundary_codes:
                logger.info(
                    f"Skipped installation plan facility {facility_id} - boundary code {facility_boundary_code} not in current boundary list")

        logger.info(
            f"Total facilities in template: {len(all_facilities)} (boundary: {len(existing_facility_ids)}, installation plan: {len(fieldplan_facilities_data)})")

        # Mark facilities as included in installation plan if they are already linked
        if fieldplan_id:
            for facility in all_facilities:
                facility_id = facility.get("facility_id")
                if facility_id in fieldplan_linked_facility_ids:
                    facility["include_in_fieldplan"] = "Yes"
                    logger.info(f"Facility {facility_id} is linked to installation plan - marking as Yes")
                    # Overlay the installation-plan-specific solar config (facilityType/systemType/
                    # solarSolutionDesignType/totalSystemCapacity) from the FieldPlanFacility's
                    # additionalFields, resolved to labels by generate_template_file_with_data's
                    # existing code->name lookup against facility_schema.
                    linked_pf = fieldplan_facility_by_id.get(facility_id)
                    if linked_pf:
                        apply_field_plan_facility_additional_fields(facility, linked_pf.get("additionalFields"))
                else:

                    facility["include_in_fieldplan"] = "No"
                    logger.info(f"Facility {facility_id} is NOT linked to installation plan - marking as No")
        else:
            # If no fieldplan_id provided, set all facilities to "No"
            for facility in all_facilities:
                facility["include_in_fieldplan"] = "No"
                logger.info(f"No fieldplan_id provided - marking facility {facility.get('facility_id')} as No")

        eligible_facilities: List[dict] = []
        if assessment_client and project_id:
            try:
                eligible_facilities = fetch_eligible_assessment_facilities(
                    assessment_client=assessment_client,
                    request_info=request_info,
                    project_id=project_id,
                    tenant_id=tenant_id,
                )
                if eligible_facilities and facility_client:
                    eligible_facility_ids = [
                        f.get("facilityId") for f in eligible_facilities if f.get("facilityId")
                    ]
                    facilities_by_id = {
                        f.get("facility_id") or f.get("facilityId"): f
                        for f in all_facilities
                        if f.get("facility_id") or f.get("facilityId")
                    }
                    missing_ids = [
                        fid for fid in eligible_facility_ids if fid not in facilities_by_id
                    ]
                    if missing_ids:
                        bulk_result = facility_client.bulk_search_facility(
                            request_info=request_info,
                            tenant_ids=[tenant_id],
                            facility_ids=missing_ids,
                            limit=max(len(missing_ids), 50),
                            send_non_paginated_response=True,
                        )
                        for facility in bulk_result.get("facilities") or []:
                            fid = facility.get("facility_id") or facility.get("facilityId")
                            if fid:
                                facilities_by_id[fid] = facility
                    all_facilities = merge_eligible_facilities_into_list(
                        all_facilities,
                        eligible_facilities,
                        facilities_by_id,
                    )
                    all_facilities = restrict_to_eligible_and_linked_facilities(
                        all_facilities,
                        eligible_facilities,
                        fieldplan_linked_facility_ids,
                    )
                    logger.info(
                        "Installation plan template restricted to %s eligible assessment facility(ies) "
                        "(%s total rows after already-linked)",
                        len(eligible_facilities),
                        len(all_facilities),
                    )
            except Exception as eligible_err:
                logger.warning(
                    "Could not enrich template with eligible assessment facilities: %s",
                    eligible_err,
                )

        all_facilities = filter_facilities_by_category(
            all_facilities,
            project_category,
            project_linked_facility_ids | fieldplan_linked_facility_ids,
        )
        logger.info(f"Facilities after category filter ({project_category}): {len(all_facilities)}")

        try:
            facility_service.generate_template_file_with_data(
                output_path=output_file_path,
                facility_schema=facility_schema,
                boundary_list=boundary_list,
                facility_data=all_facilities,
                type="fieldplan",
                extra_append_rows=0,
                optimize_for_performance=True
            )
            logger.info(f"Successfully created facility ingestion template at {output_file_path}")
        except Exception as e:
            logger.error(f"Error generating template file: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")
        background_tasks.add_task(cleanup_temp_file, output_file_path)
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        logger.error(f"Unhandled error in get_facility_ingestion_template: {e}")
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")


@router.post('/facilityIngestion',
            summary='Generate facility ingestion template Excel file with schema and boundary codes',
            response_description="Returns Excel template with facility schema and boundary codes")
async def get_facility_ingestion_template(
        facility_service: FacilityTemplateService = Depends(),
        request_info: str = Form(default=""),
        boundary_codes: str = Form(default=""),
        boundary_data: str = Form(default="")
):
    """Limits the template - its BlockBoundaryCodes sheet and its State/District/Block
    dropdowns - to the geography step's selection; with neither field, every block in the tenant.

    `boundary_codes`: a JSON list of state, district and block codes; the template holds every
    block under any of them. This is what the UI sends - the whole country is a few dozen codes.
    `boundary_data`: the older JSON country -> state -> district -> block tree (each node's
    `boundaryCode` is what counts). Still accepted, but a tree of every block outgrows the
    gateway's request-size limit (HTTP 413).

    Whatever the selection, the template holds only blocks inside the caller's jurisdiction: a
    state-only selection is cut down to the caller's own district(s), and a block outside them is
    never offered. The caller comes from the auth token (see app/utils/caller_scope.py)."""
    request_info = request_info_from_json(request_info)
    caller_scope = get_caller_scope(request_info)
    selected_boundaries: Optional[List[Boundary]] = None
    selected_codes: Optional[List[str]] = None
    if boundary_codes.strip():
        try:
            selected_codes = json.loads(boundary_codes)
            if not isinstance(selected_codes, list) or not all(isinstance(c, str) for c in selected_codes):
                raise ValueError("expected a list of codes")
        except ValueError as e:
            raise HTTPException(status_code=400, detail=f"boundary_codes is not a JSON list of codes: {e}")
        if not any(code.strip() for code in selected_codes):
            raise HTTPException(status_code=400, detail="boundary_codes is empty - select at least one block")
    elif boundary_data.strip():
        try:
            selected_boundaries = flatten_boundary_codes(json.loads(boundary_data))
        except (ValueError, TypeError, AttributeError) as e:
            raise HTTPException(status_code=400, detail=f"boundary_data is not a valid boundary tree: {e}")
        if not selected_boundaries:
            raise HTTPException(status_code=400, detail="boundary_data has no blocks - select at least one block")
    mdms_client = MDMSClient(mdms_url)
    try:
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"facility_ingestion_template_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")
        try:
            facility_schema = mdms_client.get_column_definitions_with_metadata(request_info, 'data-ingestion.FacilityIngestionSchemaWithoutBoundaryCode')
            if selected_boundaries is not None:
                template_boundaries = selected_boundaries
            else:
                template_boundaries = facility_service.get_all_boundaries(request_info)
                if selected_codes is not None:
                    template_boundaries = select_boundaries_by_codes(template_boundaries, selected_codes)
            vendor_data = facility_service.get_vendor_organisations(request_info)
        except Exception as e:
            logger.error(f"Error fetching data from external services: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=502, detail=f"External service error: {str(e)}")
        template_boundaries = caller_scope.filter_blocks(template_boundaries)
        if not template_boundaries and not caller_scope.unrestricted:
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=403, detail="None of the selected boundaries is within your jurisdiction")
        if not template_boundaries and selected_codes is not None:
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=400, detail="boundary_codes match no blocks - select at least one block")

        try:
            facility_service.generate_template_file(
                output_path=output_file_path,
                facility_schema=facility_schema,
                boundary_data=template_boundaries,
                vendor_data=vendor_data
            )
            logger.info(f"Successfully created facility ingestion template at {output_file_path}")
        except Exception as e:
            logger.error(f"Error generating template file: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")

        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except HTTPException:
        # A deliberate 400 (e.g. boundary_codes matching no blocks) keeps its status and message
        # instead of being re-wrapped as a 500 below.
        raise
    except Exception as e:
        logger.error(f"Unhandled error in get_facility_ingestion_template: {e}")
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")

@router.post('/facilityWithStaff',
            summary='Generate facility ingestion template with staff Excel file',
            response_description="Returns Excel template with facility schema")
async def get_facility_ingestion_template_with_staff(
        parent_id: str = Form(..., description="Parent project ID"),
        request_info: str = Form(..., description="Serialized RequestInfo JSON")
):
    temp_dir = tempfile.gettempdir()
    ts = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    output_filename = f"facility_staff_template_{parent_id}_{ts}.xlsx"
    output_file_path = os.path.join(temp_dir, output_filename)

    try:
        request_info = request_info_from_json(request_info)
        get_authorized_request_info(request_info)

        project_service = ProjectService()
        facilities = project_service.get_facilities(request_info, parent_id, "Staff")
        facility_template_service = FacilityTemplateService()

        try:
            original_df = pd.DataFrame(facilities)
            df = facility_template_service.add_supervisor_columns_to_dataframe(original_df)

            with pd.ExcelWriter(output_file_path, engine='openpyxl') as writer:
                df.to_excel(writer, index=False, sheet_name='Facilities_Staff')
                worksheet = writer.sheets['Facilities_Staff']
                for i, col in enumerate(df.columns):
                    column_width = max(df[col].astype(str).map(len).max(), len(col)) + 2
                    worksheet.column_dimensions[get_column_letter(i + 1)].width = column_width

            dropdowns_map = {'Role (Mandatory) ?': ['Staff', 'Field Planner']}
            add_dropdowns_to_excel(
                file_path=output_file_path,
                sheet_name="Facilities_Staff",
                dropdowns=dropdowns_map
            )

        except Exception as e:
            logger.error(f"Error generating template file: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")

        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        logger.error(f"Unhandled error in get_facility_ingestion_template_with_staff: {e}")
        cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")

@router.post('/facilityWithSupervisors',
            summary='Generate facility ingestion template with supervisors Excel file',
            response_description="Returns Excel template with facility schema")
async def get_facility_ingestion_template_with_supervisors(
        parent_id: str = Form(..., description="Parent project ID"),
        request_info: str = Form(..., description="Serialized RequestInfo JSON")
):
    temp_dir = tempfile.gettempdir()
    ts = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    output_filename = f"facility_supervisors_template_{parent_id}_{ts}.xlsx"
    output_file_path = os.path.join(temp_dir, output_filename)

    try:
        request_info = request_info_from_json(request_info)
        get_authorized_request_info(request_info)

        project_service = ProjectService()
        facilities = project_service.get_facilities(request_info, parent_id, "Supervisor")
        facility_template_service = FacilityTemplateService()

        try:
            original_df = pd.DataFrame(facilities)
            df = facility_template_service.add_supervisor_columns_to_dataframe(original_df)

            with pd.ExcelWriter(output_file_path, engine='openpyxl') as writer:
                df.to_excel(writer, index=False, sheet_name='Facilities_Supervisors')
                worksheet = writer.sheets['Facilities_Supervisors']
                for i, col in enumerate(df.columns):
                    column_width = max(df[col].astype(str).map(len).max(), len(col)) + 2
                    worksheet.column_dimensions[get_column_letter(i + 1)].width = column_width

            dropdowns_map = {'Role (Mandatory) ?': ['Supervisor', 'Field Planner']}
            add_dropdowns_to_excel(
                file_path=output_file_path,
                sheet_name="Facilities_Supervisors",
                dropdowns=dropdowns_map
            )

        except Exception as e:
            logger.error(f"Error generating template file: {e}")
            cleanup_temp_file(output_file_path)
            raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")

        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )

    except Exception as e:
        logger.error(f"Unhandled error in get_facility_ingestion_template_with_supervisors: {e}")
        cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")

@router.get('/facilitySelection',
            summary='Generate facility selection template Excel file',
            response_description="Returns Excel template with facility data")
async def get_facility_selection_template(
        facility_service: FacilityTemplateService = Depends(),
        parent_project_id: Optional[str] = Form(default=None),
        boundary_codes: str = Form(...),
        request_info: str = Form(default="")
):
    request_info = request_info_from_json(request_info)
    get_authorized_request_info(request_info)
    mdms_client = MDMSClient(mdms_url)

    boundary_code_list: List[str] = [code.strip() for code in boundary_codes.split(",") if code.strip()]

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_filename = f"facility_selection_template_{timestamp}.xlsx"
    output_file_path = create_temp_file(suffix=".xlsx")

    boundary_facilities = []
    project_facilities = []

    facility_client = None

    try:
        facility_selection_schema = mdms_client.fetch_facility_selection_schema(request_info=request_info)
    except Exception as e:
        logger.error(f"Error fetching data from external services: {e}")
        cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=502, detail=f"External service error: {str(e)}")

    if facility_service_url:
        facility_client = FacilityServiceClient(facility_service_url)
        for boundary_code in boundary_code_list:
            try:
                results = facility_client.search_facility(tenant_id='in', boundary_code=boundary_code)
                boundary_facilities.extend(results.get('facilities', []))
            except Exception as e:
                logger.error(f"Error fetching boundary facilities for boundary code {boundary_code}: {e}", exc_info=True)

    if project_service_url and parent_project_id:
        project_client = ProjectServiceClient(project_service_url)
        try:
            pf_response = project_client.search_project_facility(
                request_info=request_info,
                project_id=parent_project_id
            )
            raw_project_facilities = pf_response.get("ProjectFacilities", [])
            if raw_project_facilities and facility_client:
                for pf in raw_project_facilities:
                    facility_id = pf.get("facilityId")
                    if facility_id and any(f.get('facility_id') == facility_id for f in boundary_facilities):
                        try:
                            facility_data = facility_client.search_facility(tenant_id='in', facility_id=facility_id)
                            if facility_data:
                                project_facilities.extend(facility_data.get('facilities', []))
                        except Exception as e:
                            logger.error(f"Error fetching facility {facility_id}: {e}", exc_info=True)
        except Exception as e:
            logger.error(f"Error fetching project facilities for project {parent_project_id}: {e}", exc_info=True)

    # Intersect by facility_id
    if parent_project_id:
        intersected_facilities = project_facilities
    else:
        intersected_facilities = boundary_facilities

    try:
        facility_service.generate_selection_template_file(
            output_path=output_file_path,
            facility_selection_schema=facility_selection_schema,
            facility_data=intersected_facilities
        )
        logger.info(f"Successfully created facility ingestion template at {output_file_path}")
    except Exception as e:
        logger.error(f"Error generating template file: {e}")
        cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=500, detail=f"Template generation error: {str(e)}")

    return FileResponse(
        path=output_file_path,
        filename=output_filename,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    )


@router.post('/facilityQRGeneration', summary='Generate QR for facility',
             response_description="Returns zip with QR codes")
async def get_facility_QR_for_autologin(
        request_info: str = Form(default="")
):
    request_info_obj = request_info_from_json(request_info)

    try:
        mdms_client = MDMSClient(mdms_url=mdms_url)
        mdms_content = mdms_client.get_tenant_mapping(request_info_obj, ["as", "gj", "ml", "mn", "mz", "nl", "or", "pg", "sk"])


        base_url = "https://saura-emitra-uat.selcofoundation.org"
        password = "Health@2026"

        temp_dir = tempfile.mkdtemp()

        for tenant_id, health_facility_data in mdms_content.items():

            state = health_facility_data.get("address")
            district = health_facility_data.get("city", {}).get("districtName")
            block = health_facility_data.get("city", {}).get("blockCode")
            facility_name = health_facility_data.get("name")

            if not all([state, district, block, facility_name]):
                logger.warning(f"Skipping tenant {tenant_id}: Missing state/district/block/facility_name")
                continue

            qr_folder = os.path.join(temp_dir, state, district, block, facility_name)
            os.makedirs(qr_folder, exist_ok=True)

            conn = psycopg2.connect(**DB_CONFIG)
            with conn.cursor() as cursor:
                sql = "SELECT code FROM eg_hrms_employee WHERE tenantid = %s"
                cursor.execute(sql, (health_facility_data["code"],))
                rows = cursor.fetchall()

            if not rows:
                logger.warning(f"Skipping tenant {tenant_id} ({facility_name}): No HRMS employee code found for tenantid {health_facility_data['code']}")
                continue

            username = rows[0][0]


            if state=='Karnataka':
                url_state_name = 'digit-ui'
            else:
                url_state_name = state.lower()

            login_url = f"{base_url}/{url_state_name}/employee/user/login?tenantid={tenant_id}&username={username}&passwd={password}"

            qr = qrcode.make(login_url).convert("RGB")

            # Create a new image (taller) to hold QR and text
            width, height = qr.size
            font_size = 30
            padding = 10

            try:
                font = ImageFont.truetype("DejaVuSans-Bold.ttf", font_size)
            except:
                font = ImageFont.load_default()

            # Create a new image with extra space for text
            new_height = height + font_size + 2 * padding
            combined = Image.new("RGB", (width, new_height), "white")
            combined.paste(qr, (0, 0))

            # Draw the facility name
            draw = ImageDraw.Draw(combined)
            text = facility_name
            bbox = draw.textbbox((0, 0), text, font=font)
            text_width = bbox[2] - bbox[0]
            text_position = ((width - text_width) // 2, height + padding)
            draw.text(text_position, text, font=font, fill="black")

            # Save the combined image
            qr_filename = f"{username}.png"
            img_path = os.path.join(qr_folder, qr_filename)
            combined.save(img_path)

        # Create ZIP
        zip_path = os.path.join(tempfile.gettempdir(), "facility_qr_codes.zip")
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zipf:
            for root, _, files in os.walk(temp_dir):
                for file in files:
                    abs_file = os.path.join(root, file)
                    rel_path = os.path.relpath(abs_file, temp_dir)
                    zipf.write(abs_file, arcname=rel_path)

        shutil.rmtree(temp_dir)

        return FileResponse(
            path=zip_path,
            filename="facility_qr_codes.zip",
            media_type="application/zip"
        )
    except Exception as e:
        return {"status": "error", "message": str(e)}

@router.post('/amcConfigurationTemplate',
            summary='Generate AMC configuration ingestion template',
            response_description="Returns Excel template with facility asset metadata for AMC configurations")
async def get_amc_configuration_template(
        background_tasks: BackgroundTasks,
        payload: dict = Body(..., description="Payload containing RequestInfo, boundary_data")
):
    request_info = request_info_from_json(payload.get("RequestInfo", {}))
    tenant_id = request_info.user_info.tenant_id if request_info.user_info and request_info.user_info.tenant_id else "in"

    boundary_data = payload.get("boundary_data", {})
    project_id = payload.get("project_id")

    if not boundary_data:
        raise HTTPException(status_code=400, detail="boundary_data is required")

    if not facility_service_url:
        raise HTTPException(status_code=500, detail="Facility service is not configured")

    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    output_filename = f"amc_configuration_template_{timestamp}.xlsx"
    output_file_path = create_temp_file(suffix=".xlsx")

    sheet_name = "amc-configurations"
    columns = [
        "Facility Id",
        "NIN/HFR ID",
        "BoundaryCode",
        "Health Facility Name",
        "AMC Start Date",
        "AMC-Frequency",
        "AMC-Duration"
    ]

    try:
        # Flatten boundaries from boundary_data
        boundary_list: List[Boundary] = flatten_boundaries(boundary_data)

        # Get all project-linked facilities if project_id is provided
        project_linked_facility_ids = set()
        if project_id and project_service_url:
            try:
                project_client = ProjectServiceClient(project_service_url)
                project_facilities_response = project_client.search_project_facility(request_info, project_id)
                project_facilities = project_facilities_response.get("ProjectFacilities", [])
                project_linked_facility_ids = {pf.get("facilityId") for pf in project_facilities if pf.get("facilityId")}
                logger.info(f"Found {len(project_linked_facility_ids)} facilities currently linked to project {project_id}")
            except Exception as e:
                logger.error(f"Error fetching project facilities: {e}")
                # Continue without project facility filtering if there's an error

        # Fetch facilities by boundary codes, then optionally filter by project-linked facility ids.
        # This avoids an expensive boundary x facility nested API call pattern.
        facility_client = FacilityServiceClient(facility_service_url)
        all_facilities = []
        seen_facility_keys = set()

        def get_facility_dedup_key(facility):
            facility_id = facility.get("facility_id")
            if facility_id:
                return facility_id
            return (
                facility.get("nin_id"),
                facility.get("hfr_id"),
                facility.get("facility_name"),
                facility.get("boundary_code") or facility.get("boundaryCode")
            )

        def add_unique_facilities(facilities):
            for facility in facilities:
                dedup_key = get_facility_dedup_key(facility)
                if dedup_key in seen_facility_keys:
                    continue
                seen_facility_keys.add(dedup_key)
                all_facilities.append(facility)

        boundary_codes = [b.code for b in boundary_list if b.code]
        if boundary_codes:
            try:
                bulk_result = facility_client.bulk_search_facility_with_boundary(
                    request_info=request_info,
                    tenant_ids=["in"],
                    block_codes=boundary_codes,
                    limit=max(len(boundary_codes) * 50, 50),
                    send_non_paginated_response=True,
                )
                facilities = bulk_result.get("facilities", []) or []
                if project_id and project_linked_facility_ids:
                    facilities = [
                        f for f in facilities
                        if f.get("facility_id") in project_linked_facility_ids
                    ]
                add_unique_facilities(facilities)
            except Exception as e:
                logger.error(f"Error fetching boundary facilities in bulk for AMC template: {e}", exc_info=True)

        logger.info(
            f"Total facilities in AMC template: {len(all_facilities)} "
            f"(raw: {len(all_facilities)}, project_id: {project_id}, boundaries: {len(boundary_list)})"
        )

        # Initialize AMC scheduler client and prefetch existing configs for this project once
        # (one search call for the whole project, not one per facility - see the per-row lookup below).
        # Only ACTIVE configurations pre-fill a row: once the previous AMC is EXPIRED or CANCELLED the
        # facility is treated as having no current contract.
        # The AMC columns stay editable even when a configuration already exists: re-uploading the
        # template with a different frequency/duration is how an existing configuration gets updated
        # (see /amcConfigurationBulkIngest), so locking them would make that impossible.
        amc_client = None
        existing_amc_by_facility = {}
        if amc_scheduler_service_url and project_id:
            amc_client = AMCSchedulerServiceClient(amc_scheduler_service_url)
            try:
                all_existing_configs = amc_client.search_all_amc_configurations(
                    request_info,
                    project_id=project_id,
                    tenant_id=tenant_id,
                )
                for config in all_existing_configs:
                    facility_id = config.get("facilityId")
                    if str(config.get("status") or "").strip().upper() != AMC_ACTIVE_STATUS:
                        continue
                    if facility_id and facility_id not in existing_amc_by_facility:
                        existing_amc_by_facility[facility_id] = config
                logger.info(
                    f"Fetched {len(existing_amc_by_facility)} active AMC configurations for project {project_id}"
                )
            except Exception as e:
                logger.warning(f"Error fetching existing AMC configurations for project {project_id}: {e}")

        # AMC Start Date defaults to the Installation Report Submission Date (when SUBMIT_REPORT_A/B
        # was last actioned on the facility's installation workflow) - one bulk lookup for every
        # facility in the template, not one call per row.
        installation_submission_dates_by_facility: Dict[str, int] = {}
        if fieldPlan_activity_service_url:
            try:
                fieldplan_activity_client = FieldPlanActivityServiceClient(fieldPlan_activity_service_url)
                all_facility_ids = [f.get("facility_id") for f in all_facilities if f.get("facility_id")]
                installation_submission_dates_by_facility = fieldplan_activity_client.get_installation_report_submission_dates(
                    request_info, all_facility_ids
                )
            except Exception as e:
                logger.warning(f"Error fetching installation report submission dates for AMC template: {e}")

        def format_amc_start_date(epoch_millis):
            if not epoch_millis:
                return ""
            try:
                return datetime.fromtimestamp(epoch_millis / 1000).strftime("%d-%m-%Y")
            except (OverflowError, OSError, ValueError):
                return ""

        # Create rows for AMC configuration template - one row per facility
        # Asset types ["INVERTER","PANEL","BATTERY"] will be used as default for each configuration during processing
        rows = []

        def convert_frequency_to_display(frequency_months):
            """Convert frequency in months to display format"""
            if frequency_months == 6:
                return "Every 6 Months"
            elif frequency_months == 12:
                return "Every 1 Year"
            return ""

        def convert_duration_to_display(duration_months):
            """Convert duration in months to display format"""
            if duration_months == 12:
                return "1 Year"
            elif duration_months == 36:
                return "3 Years"
            elif duration_months == 60:
                return "5 Years"
            return ""

        for facility in all_facilities:
            # facility_details = facility.get("facility_details", {}) or {}
            nin_id = facility.get("nin_id", "")
            hfr_id = facility.get("hfr_id", "")
            # Use NIN ID if available, otherwise HFR ID, otherwise empty
            nin_hfr_id = nin_id if nin_id else (hfr_id if hfr_id else "")
            facility_name = facility.get("facility_name", "")
            boundary_code = facility.get("boundary_code") or facility.get("boundaryCode", "")
            facility_id = facility.get("facility_id", "")

            # Initialize row with empty values
            frequency_value = ""
            duration_value = ""
            start_date_value = ""

            # Read existing AMC configuration from the map prefetched once above (no per-facility call)
            if facility_id:
                existing_config = existing_amc_by_facility.get(facility_id)
                if existing_config:
                    frequency_months = existing_config.get("visitFrequencyMonths")
                    duration_months = existing_config.get("durationMonths")

                    frequency_value = convert_frequency_to_display(frequency_months)
                    duration_value = convert_duration_to_display(duration_months)
                    logger.info(f"Found existing AMC config for facility {facility_id}: frequency={frequency_value}, duration={duration_value}")

                    # An existing configuration already has an authoritative start date (the original
                    # Installation Report Submission Date, or whatever the Project Manager corrected it
                    # to on a previous upload) - it takes priority over a freshly fetched submission date.
                    start_date_value = format_amc_start_date(existing_config.get("configurationStartDate"))

                if not start_date_value:
                    start_date_value = format_amc_start_date(installation_submission_dates_by_facility.get(facility_id))

            # Create one row per facility (asset types are handled internally during processing)
            rows.append({
                "Facility Id": facility_id,
                "NIN/HFR ID": nin_hfr_id,
                "BoundaryCode": boundary_code,
                "Health Facility Name": facility_name,
                "AMC Start Date": start_date_value,
                "AMC-Frequency": frequency_value,
                "AMC-Duration": duration_value
            })

        # Create DataFrame and write to Excel
        df = pd.DataFrame(rows, columns=columns)
        with pd.ExcelWriter(output_file_path, engine='openpyxl') as writer:
            df.to_excel(writer, index=False, sheet_name=sheet_name)

            # Add Boundary Data Sheet
            boundary_records = []
            for boundary in boundary_list:
                boundary_records.append({
                    "Country": boundary.get("country", ""),
                    "State": boundary.get("state", ""),
                    "District": boundary.get("district", ""),
                    "Block": boundary.get("block", ""),
                    "BoundaryCode": boundary.get("code", "")
                })
            if not boundary_records:
                boundary_records.append({
                    "Country": "",
                    "State": "",
                    "District": "",
                    "Block": "",
                    "BoundaryCode": ""
                })

            df_boundary = pd.DataFrame(boundary_records)
            df_boundary.to_excel(writer, index=False, sheet_name="BoundaryCodes")

        # Lock the boundary sheet
        lock_excel_columns(
            file_path=output_file_path,
            sheet_name="BoundaryCodes",
            column_headers_to_unlock=[]
        )

        # Add dropdowns for amc-frequency and amc-duration
        dropdowns_map = {
            "AMC-Frequency": ["Every 6 Months", "Every 1 Year"],
            "AMC-Duration": ["1 Year", "3 Years", "5 Years"],
        }

        allow_blank_map = {
            "AMC-Frequency": True,
            "AMC-Duration": True
        }

        add_dropdowns_to_excel(
            file_path=output_file_path,
            sheet_name=sheet_name,
            dropdowns=dropdowns_map,
            allow_blank_map=allow_blank_map,
            max_extra_rows=500
        )

        # Lock prefilled rows except editable columns
        # BoundaryCode is pre-filled and should be locked
        lock_prefilled_rows_in_excel(
            file_path=output_file_path,
            sheet_name=sheet_name,
            editable_columns=["AMC Start Date", "AMC-Frequency", "AMC-Duration"],
            total_rows=len(rows),
            total_columns=len(columns),
            always_locked_columns=["BoundaryCode"],
            extra_append_rows=500
        )

        # Autofit columns
        autofit_columns(
            file_path=output_file_path,
            sheet_name=sheet_name
        )
        autofit_columns(
            file_path=output_file_path,
            sheet_name="BoundaryCodes"
        )

        background_tasks.add_task(cleanup_temp_file, output_file_path)
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        )
    except HTTPException:
        cleanup_temp_file(output_file_path)
        raise
    except Exception as e:
        logger.error(f"Unhandled error in get_amc_configuration_template: {e}")
        cleanup_temp_file(output_file_path)
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")


def _assessment_plan_geography(assessment_client, request_info, plan_id, tenant_id):
    """The boundary codes an assessment plan covers, read from the plan itself.

    Returns [] -- logged, not raised -- when the plan cannot be read or recorded no geography.
    That means "cannot check", never "covers nowhere": the include sheet is read-only and the
    upload re-checks the plan authoritatively, so a sheet with too many rows is the recoverable
    failure; an empty one over a data-shape quirk is not.
    """
    if not assessment_client:
        return []
    try:
        plan = assessment_client.search_assessment_plan(request_info, plan_id, tenant_id) or {}
    except Exception as e:
        logger.error(f"Could not read plan {plan_id} geography; not restricting the sheet: {e}",
                     exc_info=True)
        return []
    # `state` is a scalar beside geographyDetails on an assessment plan, and is the only geography
    # a plan created before districts were captured will carry.
    geography = dict(plan.get("geographyDetails") or {})
    if plan.get("state") and not geography.get("state"):
        geography.setdefault("state", plan.get("state"))
    codes = geography_scope_codes(geography)
    if not codes:
        logger.error(f"Plan {plan_id} has no usable geography; not restricting the sheet")
    return codes


@router.post(
    '/assessmentPlanIncludeTemplate',
    summary='Generate assessment plan facility include Excel template',
    response_description='Returns Excel template with project-linked facilities and Include Yes/No column',
)
async def get_assessment_plan_include_template(
        background_tasks: BackgroundTasks,
        facility_service: FacilityTemplateService = Depends(),
        payload: dict = Body(..., description="Payload object"),
):
    request_info = request_info_from_json(payload.get("RequestInfo", {}))
    project_id = payload.get("projectId")
    plan_id = payload.get("planId")
    tenant_id = payload.get("tenantId", "in")
    boundary_data = payload.get("boundary_data", {})
    # The geography the assessment was scheduled for, in the shape the plan itself stores
    # (`geographyDetails`: blocks / districts / states). Optional: when it is not sent the plan's
    # own record is read instead, so the narrowing is a backend rule rather than something each
    # caller has to remember to ask for.
    requested_geography = payload.get("geography_details") or payload.get("geographyDetails")

    if not project_id or not plan_id:
        raise HTTPException(status_code=400, detail="projectId and planId are required")

    logger.info(
        f"Generating assessment plan include template: project_id={project_id}, plan_id={plan_id}"
    )

    mdms_client = MDMSClient(mdms_url)
    project_client = ProjectServiceClient(project_service_url)
    facility_client = FacilityServiceClient(facility_service_url)
    assessment_client = AssessmentServiceClient(fieldPlan_service_url)

    try:
        facility_schema = mdms_client.get_column_definitions_with_metadata(
            request_info, "data-ingestion.FieldPlanFacilityIngestionSchema"
        )

        project_facilities_response = project_client.search_project_facility(request_info, project_id)
        project_facilities = project_facilities_response.get("ProjectFacilities", []) or []
        facility_ids = [
            pf.get("facilityId") for pf in project_facilities if pf.get("facilityId")
        ]

        availability_response = assessment_client.check_include_availability(
            request_info, plan_id, tenant_id, facility_ids
        )
        available_ids = {
            _normalize_template_facility_id(fid)
            for fid in (availability_response.get("availableFacilityIds", []) or [])
            if fid
        }
        excluded_items = availability_response.get("excluded", []) or []

        plan_facility_response = assessment_client.search_plan_facilities(
            request_info, plan_id, export_all=True
        )
        plan_facilities = plan_facility_response.get("facilities", []) or []
        plan_facility_ids = {
            _normalize_template_facility_id(f.get("facilityId"))
            for f in plan_facilities
            if f.get("facilityId")
        }
        # Questionnaires already chosen for facilities on the plan, shown again on the sheet.
        plan_questionnaires = {
            _normalize_template_facility_id(f.get("facilityId")): {
                mode: (f.get("additionalDetails") or {}).get(key)
                for mode, key in QUESTIONNAIRE_PAYLOAD_KEYS.items()
            }
            for f in plan_facilities
            if f.get("facilityId")
        }

        # Only the geography this assessment was scheduled for. Without it the sheet listed every
        # facility on the project, so a plan for one district arrived carrying other districts'
        # centres and the PM had to hunt through the lot to tick theirs.
        scope_codes = geography_scope_codes(requested_geography)
        geography_source = "request"
        if not scope_codes:
            geography_source = "plan"
            scope_codes = _assessment_plan_geography(assessment_client, request_info, plan_id, tenant_id)
        logger.info(f"Assessment include sheet geography taken from the {geography_source}: {scope_codes}")

        all_facilities = []
        excluded_facility_rows = []
        if facility_ids and facility_client:
            bulk_result = facility_client.bulk_search_facility(
                request_info=request_info,
                tenant_ids=[tenant_id],
                facility_ids=facility_ids,
                limit=max(len(facility_ids), 50),
                send_non_paginated_response=True,
                # Newest centres first. facility-service otherwise sorts by `updated_at DESC`,
                # which places a row by when it was last touched rather than when it was added,
                # leaving a freshly ingested district stranded in the middle of the sheet.
                sort_by="created_at",
                sort_order="desc",
            )
            ordered_facilities = bulk_result.get("facilities", []) or []
            facilities_by_id = {
                _normalize_template_facility_id(f.get("facility_id") or f.get("facilityId")): f
                for f in ordered_facilities
            }
            # Rows follow the order facility-service returned them in (created_at descending),
            # not the order project/facility happened to link them. A project facility the bulk
            # search did not return still gets its row, after the ones that did, so nothing is
            # lost to a gap in the facility master.
            ordered_ids = [
                _normalize_template_facility_id(f.get("facility_id") or f.get("facilityId"))
                for f in ordered_facilities
            ]
            project_facility_ids = [
                _normalize_template_facility_id(pf.get("facilityId")) for pf in project_facilities
            ]
            known_ids = set(ordered_ids)
            row_ids = ordered_ids + [fid for fid in project_facility_ids if fid not in known_ids]

            project_linked_ids = {fid for fid in project_facility_ids if fid}
            seen_ids = set()
            outside_geography = 0
            for fid in row_ids:
                if not fid or fid in seen_ids:
                    continue
                if fid not in project_linked_ids:
                    continue
                if fid not in available_ids:
                    continue
                facility = dict(facilities_by_id.get(fid, {}))
                # A centre already on the plan is kept wherever it sits: it is in the plan, so the
                # sheet has to show it for the PM to be able to take it back out.
                if (scope_codes and fid not in plan_facility_ids
                        and not is_within_scope(_extract_facility_boundary_code(facility), scope_codes)):
                    outside_geography += 1
                    continue
                seen_ids.add(fid)
                if not facility.get("facility_id") and not facility.get("facilityId"):
                    facility["facility_id"] = fid
                facility["include_in_assessment_plan"] = "Yes" if fid in plan_facility_ids else ""
                all_facilities.append(facility)

            if outside_geography:
                logger.info(f"{outside_geography} facility(ies) outside the {geography_source} "
                            f"geography {scope_codes} left out of the include sheet")

            # Latest-selected block/district first, so the centres of the area the PM just added
            # sit at the top. The sort is stable, so each area stays newest first;
            # plan centres outside the geography go last.
            if scope_codes:
                def _latest_selected_first(facility):
                    position = scope_position(_extract_facility_boundary_code(facility), scope_codes)
                    return (1, 0) if position is None else (0, -position)

                all_facilities.sort(key=_latest_selected_first)

            for item in excluded_items:
                fid = _normalize_template_facility_id(item.get("facilityId"))
                if not fid:
                    continue
                facility = dict(facilities_by_id.get(fid, {}))
                facility_name = (
                    facility.get("facility_name")
                    or facility.get("facilityName")
                    or facility.get("name")
                    or ""
                )
                excluded_facility_rows.append({
                    "Facility Id": fid,
                    "Facility Name": facility_name,
                    "Exclusion Reason": item.get("message") or item.get("code") or "Excluded",
                })

        boundary_list = _resolve_template_boundary_list(
            facility_service, request_info, boundary_data, all_facilities
        )

        # The questionnaire dropdowns offer the forms of the categories on the sheet; the facilities
        # of a plan share one category, and validation checks each row against its own anyway.
        questionnaire_options = load_questionnaire_options(mdms_client, request_info)
        for facility in all_facilities:
            fid = _normalize_template_facility_id(facility.get("facility_id") or facility.get("facilityId"))
            category = facility.get("facility_category") or facility.get("facilityCategory")
            prefill = {}
            for mode, code in plan_questionnaires.get(fid, {}).items():
                label = questionnaire_options.form_label(category, mode, code) if code else None
                if label:
                    prefill[QUESTIONNAIRE_HEADERS[mode]] = label
            facility["template_prefill"] = prefill
        sheet_categories = {
            questionnaire_options.category_code(f.get("facility_category") or f.get("facilityCategory"))
            for f in all_facilities
        } - {""}
        if not sheet_categories:
            sheet_categories = set(questionnaire_options.options)
        questionnaire_columns = {
            header: questionnaire_options.labels(mode, sorted(sheet_categories))
            for mode, header in QUESTIONNAIRE_HEADERS.items()
        }
        for header, labels in questionnaire_columns.items():
            if not labels:
                logger.error(f"No assessment form configured in {CATEGORY_ASSESSMENT_FORM_SCHEMA} for "
                             f"'{header}' and categories {sorted(sheet_categories)}")

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"assessment_plan_facilities_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")

        facility_service.generate_template_file_with_data(
            output_path=output_file_path,
            facility_schema=facility_schema,
            boundary_list=boundary_list,
            facility_data=all_facilities,
            type="assessment_include",
            extra_append_rows=0,
            optimize_for_performance=True,
            mandatory_dropdown_columns=questionnaire_columns,
        )

        if excluded_facility_rows:
            _append_excluded_facilities_sheet(output_file_path, excluded_facility_rows)

        background_tasks.add_task(cleanup_temp_file, output_file_path)
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error generating assessment plan include template: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


ASSESSMENT_EXPORT_BASE_COLUMNS = (
    "Plan Facility Id",
    "Facility Id",
    "Facility Name",
    "Category",
    "Type",
    "District",
    "Block",
    "Remote Status",
    "On-site Status",
    "Assessment Result",
    "Completion Status",
)

PHONE_ANSWER_PREFIX = "Phone - "
FIELD_ANSWER_PREFIX = "Field - "

# Excel caps a sheet at 16384 columns; stay well under it even for very wide forms.
MAX_QUESTION_COLUMNS_PER_PHASE = 400


class _OrderedLabels:
    """Union of question labels across facilities, keeping first-seen (MDMS schema) order."""

    def __init__(self):
        self._labels = []
        self._seen = set()

    def add(self, label: str) -> bool:
        if label in self._seen:
            return True
        if len(self._labels) >= MAX_QUESTION_COLUMNS_PER_PHASE:
            return False
        self._seen.add(label)
        self._labels.append(label)
        return True

    def __iter__(self):
        return iter(self._labels)


def _response_summary_columns(summary, prefix: str, questions: "_OrderedLabels") -> dict:
    """Turn ["<label>: <answer>", ...] into {"<prefix><label>": "<answer>"}.

    Labels themselves contain no ": ", so splitting on the first occurrence is safe;
    answers keep any separators they contain (e.g. "Medical Officer, Pharmacist").
    """
    columns = {}
    for entry in summary or []:
        if not isinstance(entry, str):
            continue
        label, separator, answer = entry.partition(": ")
        if not separator:
            # No label/answer split (e.g. a bare remark) - keep it in a catch-all column.
            label, answer = "Other", entry
        label = label.strip()
        if not label or not questions.add(label):
            continue
        column = prefix + label
        if column in columns:
            columns[column] = f"{columns[column]}; {answer}"
        else:
            columns[column] = answer
    return columns


@router.post(
    '/assessmentPlanFacilityExport',
    summary='Export assessment plan facility grid to Excel',
    response_description='Returns read-only Excel export of plan facilities',
)
async def export_assessment_plan_facilities(
        background_tasks: BackgroundTasks,
        payload: dict = Body(..., description="Payload object"),
):
    request_info = request_info_from_json(payload.get("RequestInfo", {}))
    plan_id = payload.get("planId")
    filters = payload.get("filters") or {}

    if not plan_id:
        raise HTTPException(status_code=400, detail="planId is required")

    logger.info(f"Exporting assessment plan facilities: plan_id={plan_id}")
    assessment_client = AssessmentServiceClient(fieldPlan_service_url)

    try:
        search_result = assessment_client.search_plan_facilities(
            request_info=request_info,
            plan_id=plan_id,
            filters=filters,
            export_all=True,
            include_response_summary=True,
        )
        facilities = search_result.get("facilities", []) or []

        rows = []
        phone_questions = _OrderedLabels()
        field_questions = _OrderedLabels()
        for facility in facilities:
            row = {
                "Plan Facility Id": facility.get("planFacilityId", ""),
                "Facility Id": facility.get("facilityId", ""),
                "Facility Name": facility.get("facilityName", ""),
                "Category": facility.get("facilityCategory", ""),
                "Type": facility.get("facilityType", ""),
                "District": facility.get("district", ""),
                "Block": facility.get("block", ""),
                "Remote Status": facility.get("phoneStatus", ""),
                "On-site Status": facility.get("fieldStatus", ""),
                "Assessment Result": facility.get("overallStatus", ""),
                "Completion Status": facility.get("assessmentCompletionStatus", ""),
            }
            # Each response-summary entry is one question rendered as "<label>: <answer>".
            # Spread them into one column per question so answers stay comparable across facilities.
            row.update(_response_summary_columns(
                facility.get("phoneResponseSummary"), PHONE_ANSWER_PREFIX, phone_questions))
            row.update(_response_summary_columns(
                facility.get("fieldResponseSummary"), FIELD_ANSWER_PREFIX, field_questions))
            rows.append(row)

        column_order = list(ASSESSMENT_EXPORT_BASE_COLUMNS)
        column_order += [PHONE_ANSWER_PREFIX + label for label in phone_questions]
        column_order += [FIELD_ANSWER_PREFIX + label for label in field_questions]

        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        output_filename = f"assessment_plan_facilities_{timestamp}.xlsx"
        output_file_path = create_temp_file(suffix=".xlsx")

        df = pd.DataFrame(rows, columns=column_order).fillna("")
        df.to_excel(output_file_path, index=False, sheet_name="PlanFacilities")
        autofit_columns(file_path=output_file_path, sheet_name="PlanFacilities")

        background_tasks.add_task(cleanup_temp_file, output_file_path)
        return FileResponse(
            path=output_file_path,
            filename=output_filename,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error exporting assessment plan facilities: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
