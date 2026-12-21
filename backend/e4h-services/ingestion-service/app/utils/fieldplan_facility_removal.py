"""
Removing a facility from an installation plan: the FieldPlanFacility link and the facility's
ActivityFacilities go together, and only while installation work has not started.
"""
from typing import Any, Dict, Iterable, List, Optional, Tuple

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

    # ActivityFacilities first, the plan link second. The delete is the step that can refuse (the
    # activity service re-checks the status) or fail; doing it first means a failure leaves the
    # facility fully on the plan, to be retried. The other order left it off the plan with a live
    # ActivityFacility nothing would retry - gone from the plan and the APK, still on the
    # reviewer's list. If the unlink below fails instead, the facility stays linked without an
    # ActivityFacility, and re-saving the plan as SCHEDULED revives it.
    activity_facility_ids = sorted({af.get("id") for af in activity_facilities})
    if activity_facility_ids:
        fieldplan_activity_client.delete_facility_activity(
            request_info=request_info, facility_activity_id=activity_facility_ids
        )

    fieldplan_client.unlink_fieldplan_facility(
        request_info=request_info,
        fieldplan_id=fieldplan_id,
        facility_id=facility_id,
        fieldplan_facility_data=fieldplan_facility_data,
    )

    return True, "Unlinked"


def project_removal_blocking_statuses(
    request_info: RequestInfo,
    fieldplan_activity_client: FieldPlanActivityServiceClient,
    project_id: str,
    facility_ids: Iterable[str],
) -> Dict[str, List[str]]:
    """
    Facilities that cannot be removed from the project, mapped to the installation statuses that
    block it: the same rule as removing a facility from an installation plan, applied to every
    installation plan of the project. Once a facility's installation report has been submitted
    (awaiting QC approval, or past it) the facility stays on the project.
    """
    wanted = {str(f).strip() for f in facility_ids if f and str(f).strip()}
    if not wanted:
        return {}

    blocking: Dict[str, set] = {}
    for af in fieldplan_activity_client.search_activity_facilities_by_facility_ids(request_info, sorted(wanted)):
        facility_id = af.get("facilityId")
        if facility_id not in wanted:
            continue
        # Only installations on this project's plans. A row without its plan can't be placed,
        # so it is counted - refusing a removal is recoverable, wrongly allowing one is not.
        plan_project_id = (af.get("fieldPlan") or {}).get("projectId")
        if plan_project_id and plan_project_id != project_id:
            continue
        status = str(af.get("status") or "").strip().upper()
        if status and status not in REMOVABLE_ACTIVITY_FACILITY_STATUSES:
            blocking.setdefault(facility_id, set()).add(status)

    return {facility_id: sorted(statuses) for facility_id, statuses in blocking.items()}


def remove_facility_from_project_fieldplans(
    request_info: RequestInfo,
    fieldplan_client: FieldPlanServiceClient,
    fieldplan_activity_client: FieldPlanActivityServiceClient,
    facility_id: str,
    fieldplan_links: List[Dict[str, Any]],
) -> Tuple[bool, str]:
    """
    Removes a facility being taken off a project from every installation plan of that project it is
    linked to (fieldplan_links: its FieldPlanFacility rows on those plans), so it leaves the plan, the
    APK and the reviewer's list together with the project.

    Stops at the first plan that refuses or fails and returns (False, message): the caller must then
    keep the facility on the project, so it can be retried and never ends up off the project but
    still installing. Plans already done stay done - each removal is complete on its own.
    """
    for link in fieldplan_links:
        fieldplan_id = link.get("fieldPlanId")
        if not fieldplan_id:
            continue
        removed, message = remove_facility_from_fieldplan(
            request_info=request_info,
            fieldplan_client=fieldplan_client,
            fieldplan_activity_client=fieldplan_activity_client,
            fieldplan_id=fieldplan_id,
            facility_id=facility_id,
            fieldplan_facility_data=link,
        )
        if not removed:
            return False, message
    return True, "Unlinked"


def project_removal_error(statuses: List[str]) -> str:
    """The Excel status/error text for a facility kept on the project by project_removal_blocking_statuses."""
    return (
        "Error: Cannot remove from project - installation report already submitted "
        f"(status: {', '.join(statuses)})"
    )
