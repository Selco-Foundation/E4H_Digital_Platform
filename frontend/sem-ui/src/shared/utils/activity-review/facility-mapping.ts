import type { ActivityFacilityRow, ReviewFacility } from "../../types/activity-facility";
import { isRectificationSite } from "./rectification";

export function toReviewFacility(row: ActivityFacilityRow): ReviewFacility {
  const record = row.activityFacility;

  return {
    id: record.id,
    facilityId: record.facilityId,
    facilityName: record.facility?.facility_name ?? "",
    status: record.status ?? "",
    block: record.facility?.boundary?.block,
    district: record.facility?.boundary?.district,
    assignedTo: record.staffVendorName,
    activityType: record.activityType,
    isRectificationSite: isRectificationSite(record.additionalDetails),
    canAct: record.canAct === true,
  };
}
