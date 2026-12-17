import { contextPath } from "@/shared";
import { IR_ROUTES } from "../constants/routes";

export function irInstallationPlansPath() {
  return `/${contextPath()}${IR_ROUTES.installationPlans}`;
}

/** `planId` is the activity assignment's id, as installation-ui's QC routes use it. */
export function irActivitiesPath(planId: string) {
  return `${irInstallationPlansPath()}/${planId}/activities`;
}

export function irActivityReviewPath(planId: string, activityId: string) {
  return `${irActivitiesPath(planId)}/${activityId}/review`;
}
