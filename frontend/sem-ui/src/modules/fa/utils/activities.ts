import type { ActivityAdditionalDetails, ActivityFacilityRecord } from "../types/activity";
import { formatMonthFirst } from "./dates";

const isTruthyFlag = (value: unknown) =>
  value === true || (typeof value === "string" || typeof value === "number"
    ? ["true", "yes", "1"].includes(String(value).trim().toLowerCase())
    : false);

/** Whether the work corrects an earlier installation. The flag comes on its own, or as one of `fields`. */
export function isRectificationSite(details: ActivityAdditionalDetails | undefined): boolean {
  if (!details) {
    return false;
  }
  if ("rectificationSite" in details) {
    return isTruthyFlag(details.rectificationSite);
  }
  return isTruthyFlag(details.fields?.find((field) => field?.key === "rectificationSite")?.value);
}

export interface ActivityRow {
  id: string;
  type?: string;
  projectName?: string;
  planName?: string;
  startDate: string;
  endDate: string;
  isRectification: boolean;
  /** An assessment's report is a page of its own. */
  isAssessment: boolean;
}

export function toActivityRow(activity: ActivityFacilityRecord | undefined): ActivityRow {
  const isAssessment = activity?.activityType?.toUpperCase() === "ASSESSMENT";
  return {
    id: activity?.id ?? "",
    type: activity?.activityType,
    projectName: activity?.fieldPlan?.project?.name,
    planName: activity?.fieldPlan?.name,
    startDate: formatMonthFirst(activity?.activatedAt),
    // Finishing an assessment never sets completedAt, so the plan's end date stands in.
    endDate: formatMonthFirst(isAssessment ? activity?.fieldPlan?.endDate : activity?.completedAt),
    isRectification: isRectificationSite(activity?.additionalDetails),
    isAssessment,
  };
}
