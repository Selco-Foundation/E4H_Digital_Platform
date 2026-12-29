import { contextPath } from "@/shared";
import { FA_ROUTES } from "../constants/routes";

export function facilitiesPath() {
  return `/${contextPath()}${FA_ROUTES.facilities}`;
}

export function bulkAddPath() {
  return `/${contextPath()}${FA_ROUTES.bulkAdd}`;
}

export function facilityPath(facilityId: string) {
  return `${facilitiesPath()}/${encodeURIComponent(facilityId)}`;
}

export function activityPath(facilityId: string, activityId: string) {
  return `${facilityPath(facilityId)}/activities/${encodeURIComponent(activityId)}`;
}

export function assessmentPath(facilityId: string, planFacilityId: string) {
  return `${facilityPath(facilityId)}/assessments/${encodeURIComponent(planFacilityId)}`;
}
