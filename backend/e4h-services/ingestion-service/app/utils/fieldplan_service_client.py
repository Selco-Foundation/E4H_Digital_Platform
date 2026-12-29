import json
from typing import Dict, Any, List, Optional

import pandas as pd
import requests

from app.core.logging import AppLogger
from app.schemas.request_info import RequestInfo
from app.schemas.vendor_ingestion_shema_response import ResponseInfo

logger = AppLogger().get_logger()


class FieldPlanServiceClient:
    def __init__(self, fieldPlan_service_url: str):
        self.fieldPlan_service_url = fieldPlan_service_url

    def create_fieldPlan_facility(
        self,
        request_info: RequestInfo,
        fieldPlan_id: str,
        facility_id: str,
        source_plan_facility_id: Optional[str] = None,
        assessment_plan_id: Optional[str] = None,
        additional_fields: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/_create"
        headers = {
            "Content-Type": "application/json"
        }

        field_plan_facility: Dict[str, Any] = {
            'facilityId': facility_id,
            'fieldPlanId': fieldPlan_id,
            'isdeleted': False,
            'tenantId': 'in'
        }
        if source_plan_facility_id:
            field_plan_facility['sourcePlanFacilityId'] = source_plan_facility_id
        if additional_fields:
            field_plan_facility['additionalFields'] = additional_fields

        payload = {
            'RequestInfo': request_info.model_dump(by_alias=True, exclude_none=True),
            'FieldPlanFacility': field_plan_facility,
        }
        logger.trace(f"Creating installation plan facility: fieldplan_id={fieldPlan_id}, facility_id={facility_id}")
        response = requests.post(url, headers=headers, json=payload)
        response.raise_for_status()
        return response.json()

    def create_fieldPlan_facility_bulk(
        self,
        request_info: RequestInfo,
        fieldPlan_id: str,
        facilities: List[Dict[str, Any]],
    ):
        """
        Bulk-link facilities to an installation plan.

        Each item in ``facilities`` must contain ``facilityId`` and may include
        ``additionalFields`` (schema/version/fields).
        """
        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/bulk/_create"
        headers = {
            "Content-Type": "application/json"
        }

        field_plan_facilities = []
        for facility in facilities:
            entry: Dict[str, Any] = {
                "facilityId": facility["facilityId"],
                "fieldPlanId": fieldPlan_id,
                "isdeleted": False,
                "tenantId": "in",
            }
            additional_fields = facility.get("additionalFields")
            if additional_fields:
                entry["additionalFields"] = additional_fields
            source_plan_facility_id = facility.get("sourcePlanFacilityId")
            if source_plan_facility_id:
                entry["sourcePlanFacilityId"] = source_plan_facility_id
            field_plan_facilities.append(entry)

        payload = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlanFacilities": field_plan_facilities,
        }
        logger.trace(
            f"Bulk creating installation plan facilities: fieldplan_id={fieldPlan_id}, count={len(facilities)}"
        )
        try:
            response = requests.post(url, headers=headers, json=payload)
            logger.info(f"Installation plan bulk create accepted: fieldplan_id={fieldPlan_id}, count={len(facilities)}")
            logger.debug(f"Bulk create response status: {response.status_code}")
            return response
        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error bulk creating installation plan facilities: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error bulk creating installation plan facilities: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error bulk creating installation plan facilities: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error bulk creating installation plan facilities: {req_err}", exc_info=True)
            raise req_err

    def update_fieldPlan_facility_bulk(
        self,
        request_info: RequestInfo,
        updates: List[Dict[str, Any]],
    ):
        """
        Bulk-update editable fields (systemType, solarSolutionDesignType, totalSystemCapacity,
        customSolarSolutionDesignType, customTotalSystemCapacity) of already-linked
        FieldPlanFacilities via POST /field-planner/v1/field-plans/facility/bulk/_update.

        Each item in ``updates`` must contain the existing FieldPlanFacility's ``id``,
        ``facilityId`` and ``fieldPlanId`` (FieldPlanFacility's tenantId/facilityId/fieldPlanId
        are @NotNull on the shared model even on this update path, so they must be resent even
        though field-planner overwrites them from the DB record right after validation) and may
        include ``additionalFields`` (schema/version/fields) carrying the new values - any key
        other than the 5 editable ones is ignored by field-planner, which merges onto the DB
        record rather than replacing it wholesale.
        """
        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/bulk/_update"
        headers = {
            "Content-Type": "application/json"
        }

        field_plan_facilities = []
        for update in updates:
            entry: Dict[str, Any] = {
                "id": update["id"],
                "facilityId": update["facilityId"],
                "fieldPlanId": update["fieldPlanId"],
                "tenantId": "in",
            }
            additional_fields = update.get("additionalFields")
            if additional_fields:
                entry["additionalFields"] = additional_fields
            field_plan_facilities.append(entry)

        payload = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlanFacilities": field_plan_facilities,
        }
        logger.trace(f"Bulk updating installation plan facilities: count={len(updates)}")
        try:
            response = requests.post(url, headers=headers, json=payload)
            logger.info(f"Installation plan facility bulk update accepted: count={len(updates)}")
            logger.debug(f"Bulk update response status: {response.status_code}")
            return response
        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error bulk updating installation plan facilities: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error bulk updating installation plan facilities: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error bulk updating installation plan facilities: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error bulk updating installation plan facilities: {req_err}", exc_info=True)
            raise req_err

    def search_fieldPlan(self, request_info: RequestInfo, fieldplan_id: str) -> Dict[str, Any]:
        tenant_id = "in"
        limit = 1000
        offset = 0
        all_facilities = []

        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/_search"
        headers = {
            "Content-Type": "application/json"
        }

        try:
            # First request to get total count
            payload = {
                "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
                "FieldPlans": {
                    "ids": [fieldplan_id],
                    "tenantId": tenant_id
                }
            }
            params = {
                "tenantId": tenant_id,
                "limit": limit,
                "offset": offset,
                "includeDeleted": "false"
            }
            response = requests.post(url, headers=headers, json=payload, params=params)
            response.raise_for_status()

            data = response.json()
            total_count = data.get("TotalCount", 0)
            all_facilities.extend(data.get("FieldPlans", []))

            # If more pages are present, fetch them
            while len(all_facilities) < total_count:
                offset += limit
                params["offset"] = offset
                response = requests.post(url, headers=headers, json=payload, params=params)
                response.raise_for_status()
                data = response.json()
                all_facilities.extend(data.get("FieldPlans", []))

            return {
                "TotalCount": total_count,
                "FieldPlans": all_facilities
            }

        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error searching installation plan: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error searching installation plan: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error searching installation plan: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error searching installation plan: {req_err}", exc_info=True)
            raise req_err

    def search_fieldplan_facility(self, request_info: RequestInfo, fieldplan_id: str) -> Dict[str, Any]:
        tenant_id = "in"
        limit = 1000
        offset = 0
        all_facilities = []

        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/_search"
        headers = {
            "Content-Type": "application/json"
        }

        try:
            # First request to get total count
            payload = {
                "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
                "FieldPlanFacility": {
                    "fieldPlanId": [fieldplan_id]
                }
            }
            params = {
                "tenantId": tenant_id,
                "limit": limit,
                "offset": offset,
                "includeDeleted": "false"
            }
            response = requests.post(url, headers=headers, json=payload, params=params)
            response.raise_for_status()

            data = response.json()
            total_count = data.get("TotalCount", 0)
            all_facilities.extend(data.get("FieldPlanFacilities", []))

            # If more pages are present, fetch them
            while len(all_facilities) < total_count:
                offset += limit
                params["offset"] = offset
                response = requests.post(url, headers=headers, json=payload, params=params)
                response.raise_for_status()
                data = response.json()
                all_facilities.extend(data.get("FieldPlanFacilities", []))

            return {
                "TotalCount": total_count,
                "FieldPlanFacilities": all_facilities
            }

        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error searching installation plan facility: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error searching installation plan facility: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error searching installation plan facility: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error searching installation plan facility: {req_err}", exc_info=True)
            raise req_err


    def search_fieldplan_ids_by_project(self, request_info: RequestInfo, project_id: str) -> List[str]:
        """Ids of the project's installation plans (plan_type FIELD_PLAN - the search excludes assessments)."""
        tenant_id = "in"
        limit = 1000
        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/_search"
        payload = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlans": {"projectIds": [project_id], "tenantId": tenant_id},
        }
        params = {"tenantId": tenant_id, "limit": limit, "offset": 0, "includeDeleted": "false"}

        plan_ids: List[str] = []
        while True:
            response = requests.post(url, headers={"Content-Type": "application/json"}, json=payload, params=params)
            response.raise_for_status()
            data = response.json()
            rows = data.get("FieldPlans", []) or []
            plan_ids.extend(plan.get("id") for plan in rows if plan.get("id"))
            params["offset"] += len(rows)
            if not rows or params["offset"] >= (data.get("TotalCount") or 0):
                break
        return plan_ids

    def search_fieldplan_facilities_by_facility_ids(
        self, request_info: RequestInfo, facility_ids: List[str], fieldplan_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """The live FieldPlanFacility links of the given facilities on the given installation plans."""
        if not facility_ids or not fieldplan_ids:
            return []
        tenant_id = "in"
        limit = 1000
        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/_search"
        payload = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlanFacility": {"facilityId": list(facility_ids), "fieldPlanId": list(fieldplan_ids)},
        }
        params = {"tenantId": tenant_id, "limit": limit, "offset": 0, "includeDeleted": "false"}

        links: List[Dict[str, Any]] = []
        while True:
            response = requests.post(url, headers={"Content-Type": "application/json"}, json=payload, params=params)
            response.raise_for_status()
            data = response.json()
            rows = data.get("FieldPlanFacilities", []) or []
            links.extend(rows)
            params["offset"] += len(rows)
            if not rows or params["offset"] >= (data.get("TotalCount") or 0):
                break
        return links

    def unlink_fieldplan_facility(self, request_info: RequestInfo, fieldplan_id: str, facility_id: str,
                                  fieldplan_facility_data: Dict[str, Any] = None):
        """
        Unlink a facility from an installation plan by setting isDeleted to True
        """
        try:
            logger.trace(f"Unlinking installation plan facility: fieldplan_id={fieldplan_id}, facility_id={facility_id}")
            # Use provided project_facility_data if available, otherwise search for it
            if fieldplan_facility_data:
                target_facility = fieldplan_facility_data
                logger.debug(f"Using provided FieldPlanFacility data for facility {facility_id}")
            else:
                # Fallback: Use existing search method to find the FieldPlanFacility record
                logger.debug(f"Searching for FieldPlanFacility record for facility {facility_id}")
                search_response = self.search_fieldplan_facility(request_info, fieldplan_id)
                fieldplan_facilities = search_response.get("FieldPlanFacilities", [])

                # Find the specific facility in the results
                target_facility = None
                for pf in fieldplan_facilities:
                    if pf.get("facilityId") == facility_id:
                        target_facility = pf
                        break

                if not target_facility:
                    logger.warning(f"No FieldPlanFacility record found for facility {facility_id} and installation plan {fieldplan_id}")
                    return None

            fieldplan_facility_id = target_facility.get("id")

            if not fieldplan_facility_id:
                logger.warning("No ID found for FieldPlanFacility record")
                return None

            logger.debug(f"Found FieldPlanFacility record with ID: {fieldplan_facility_id}")

            # Now update the record to set isDeleted = True
            update_url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plans/facility/_unassign"
            update_headers = {
                "Content-Type": "application/json"
            }

            # Build FieldPlanFacility payload - only include rowVersion if present
            fieldplan_facility_payload = {
                'id': fieldplan_facility_id,
                'facilityId': facility_id,
                'fieldPlanId': fieldplan_id,
                'isdeleted': True,
                'tenantId': 'in'
            }

            update_payload = {
                'RequestInfo': request_info.model_dump(by_alias=True, exclude_none=True),
                'FieldPlanFacility': fieldplan_facility_payload
            }

            update_response = requests.post(update_url, headers=update_headers, json=update_payload)
            update_response.raise_for_status()
            logger.info(f"Installation plan facility unlinked successfully: fieldplan_id={fieldplan_id}, facility_id={facility_id}")
            logger.debug(f"Unlink response: {json.loads(update_response.text)}")
            return update_response

        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error unlinking installation plan facility: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error unlinking installation plan facility: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error unlinking installation plan facility: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error unlinking installation plan facility: {req_err}", exc_info=True)
            raise req_err

    def create_field_plan_templates(
        self,
        request_info: RequestInfo,
        items: List[Dict[str, Any]],
        files: List[tuple],
    ):
        """
        Store N ICC reports' converted JSON (plus their uploaded Excel files) via the bulk
        endpoint POST /field-planner/v1/field-plan-templates/_create.

        Sends:
          - "request": one FieldPlanTemplateBulkRequest JSON object with an N-element
            FieldPlanTemplates list.
          - "excelFiles": the N uploaded Excel files as N separate multipart parts all sharing
            the same field name "excelFiles" (not indexed) - matched positionally to
            FieldPlanTemplates[i] on the Java side.

        `items` and `files` must be the same length and already paired positionally; `files` is
        a list of (file_name, file_bytes) tuples.
        """
        if len(items) != len(files):
            raise ValueError(f"items ({len(items)}) and files ({len(files)}) must be the same length")

        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plan-templates/_create"

        bulk_request = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlanTemplates": [
                {
                    "tenantId": item["tenant_id"],
                    "fieldPlanId": item["field_plan_id"],
                    "systemType": item["system_type"],
                    "totalCapacity": item["total_capacity"],
                    "templateData": item["template_data"],
                    "rectificationSite": item.get("rectification_site", False),
                }
                for item in items
            ],
        }

        # `requests` accepts `files` as a list of (field_name, value_tuple) pairs, not just a
        # dict - this is the only way to send multiple parts under the SAME field name
        # ("excelFiles" repeated N times), which a dict cannot express.
        multipart_fields = [
            ("request", (None, json.dumps(bulk_request), "application/json")),
        ]
        for file_name, file_bytes in files:
            multipart_fields.append((
                "excelFiles",
                (file_name, file_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
            ))

        logger.trace(f"Creating {len(items)} installation plan template(s) in one bulk call")
        try:
            response = requests.post(url, files=multipart_fields)
            logger.info(f"Installation plan template bulk request sent: count={len(items)}, status={response.status_code}")
            return response
        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error creating installation plan templates: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error creating installation plan templates: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error creating installation plan templates: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error creating installation plan templates: {req_err}", exc_info=True)
            raise req_err

    def update_field_plan_templates(
        self,
        request_info: RequestInfo,
        items: List[Dict[str, Any]],
        files: List[tuple],
    ):
        """
        Update N existing installation plan templates via the bulk endpoint
        POST /field-planner/v1/field-plan-templates/_update.

        Sends:
          - "request": one FieldPlanTemplateBulkRequest JSON object with an N-element
            FieldPlanTemplates list, each carrying the existing template's "id".
          - "excelFiles": omitted entirely when `files` is empty (metadata-only update, every
            template keeps its existing file), otherwise exactly N multipart parts sharing the
            field name "excelFiles" - field-planner rejects a partial list that doesn't match
            the template count 1:1.

        `items` each need an "id" key identifying the template being updated. `files` is a list
        of (file_name, file_bytes) tuples; if non-empty it must be the same length as `items`.
        """
        if files and len(items) != len(files):
            raise ValueError(f"items ({len(items)}) and files ({len(files)}) must be the same length")

        url = f"{self.fieldPlan_service_url}/field-planner/v1/field-plan-templates/_update"

        bulk_request = {
            "RequestInfo": request_info.model_dump(by_alias=True, exclude_none=True),
            "FieldPlanTemplates": [
                {
                    "id": item["id"],
                    "tenantId": item["tenant_id"],
                    "fieldPlanId": item["field_plan_id"],
                    "systemType": item["system_type"],
                    "totalCapacity": item["total_capacity"],
                    "templateData": item.get("template_data"),
                    # None -> field-planner keeps the stored value; a different value is rejected
                    "rectificationSite": item.get("rectification_site"),
                }
                for item in items
            ],
        }

        multipart_fields = [
            ("request", (None, json.dumps(bulk_request), "application/json")),
        ]
        for file_name, file_bytes in files:
            multipart_fields.append((
                "excelFiles",
                (file_name, file_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
            ))

        logger.trace(f"Updating {len(items)} installation plan template(s) in one bulk call, files={len(files)}")
        try:
            response = requests.post(url, files=multipart_fields)
            logger.info(f"Installation plan template bulk update sent: count={len(items)}, status={response.status_code}")
            return response
        except requests.exceptions.HTTPError as http_err:
            logger.error(f"HTTP error updating installation plan templates: {http_err}", exc_info=True)
            raise http_err
        except requests.exceptions.ConnectionError as conn_err:
            logger.error(f"Connection error updating installation plan templates: {conn_err}", exc_info=True)
            raise conn_err
        except requests.exceptions.Timeout as timeout_err:
            logger.error(f"Timeout error updating installation plan templates: {timeout_err}", exc_info=True)
            raise timeout_err
        except requests.exceptions.RequestException as req_err:
            logger.error(f"Request error updating installation plan templates: {req_err}", exc_info=True)
            raise req_err