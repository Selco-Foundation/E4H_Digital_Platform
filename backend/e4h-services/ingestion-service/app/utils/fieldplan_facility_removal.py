"""
Removing a facility from an installation plan: the FieldPlanFacility link and the facility's
ActivityFacilities go together, and only while installation work has not started.
"""
from typing import Any, Dict, List, Optional, Tuple

from app.core.logging import AppLogger
from app.schemas.request_info import RequestInfo
from app.utils.fieldplan_activity_service_client import FieldPlanActivityServiceClient
from app.utils.fieldplan_service_client import FieldPlanServiceClient

logger = AppLogger().get_logger()

# Activity facility statuses in which a facility can still be removed from its installation plan -
# nothing has been submitted for it yet: SCHEDULED and the two states it is assigned into from there
# (ASSIGN_FIELD_STAFF / ASSIGN_FIELD_SUPERVISOR). Matches field-planner-activity's
# ActivityConstants.REMOVABLE_ACTIVITY_FACILITY_STATUSES, which enforces the same rule on delete.
REMOVABLE_ACTIVITY_FACILITY_STATUSES = {"SCHEDULED", "ASSIGNED_TO_FIELD_STAFF", "ASSIGNED_TO_FIELD_SUPERVISOR"}


def _activity_facilities_of(facility_activity_response: Dict[str, Any]) -> List[Dict[str, Any]]:
    return [
        fa.get("activityFacility")
        for fa in facility_activity_response.get("FacilityActivities", []) or []
        if fa.get("activityFacility") and fa.get("activityFacility").get("id")
    ]


def remove_facility_from_fieldplan(
    request_info: RequestInfo,
    fieldplan_client: FieldPlanServiceClient,
    fieldplan_activity_client: FieldPlanActivityServiceClient,
    fieldplan_id: str,
    facility_id: str,
    fieldplan_facility_data: Optional[Dict[str, Any]] = None,
) -> Tuple[bool, str]:
    """
    Unlinks the facility from the installation plan and deletes its ActivityFacilities.

    Checks the ActivityFacilities first and changes nothing if any of them has moved past
    REMOVABLE_ACTIVITY_FACILITY_STATUSES, so a refused removal never leaves the facility half
    removed (unlinked from the plan but still on field staff's list, or the reverse).

    Returns (removed, message) - message is what goes in the Excel status column.
    """
    activity_facilities = _activity_facilities_of(
        fieldplan_activity_client.search_facility_activity(request_info, fieldplan_id, facility_id)
    )

    blocking_statuses = sorted({
        str(af.get("status"))
        for af in activity_facilities
        if af.get("status") and str(af.get("status")).strip().upper() not in REMOVABLE_ACTIVITY_FACILITY_STATUSES
    })
    if blocking_statuses:
        logger.info(
            f"Not removing facility {facility_id} from installation plan {fieldplan_id}: "
            f"installation in progress (status: {', '.join(blocking_statuses)})"
        )
        return False, (
            "Error: Cannot unlink - installation already in progress "
            f"(status: {', '.join(blocking_statuses)})"
        )

    fieldplan_client.unlink_fieldplan_facility(
        request_info=request_info,
        fieldplan_id=fieldplan_id,
        facility_id=facility_id,
        fieldplan_facility_data=fieldplan_facility_data,
    )

    activity_facility_ids = list({af.get("id") for af in activity_facilities})
    if activity_facility_ids:
        fieldplan_activity_client.delete_facility_activity(
            request_info=request_info, facility_activity_id=activity_facility_ids
        )

    return True, "Unlinked"
