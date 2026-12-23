import type {
  AmcPlanSearchResponse,
  AssessmentPlanSearchResponse,
  FieldPlanDetail,
  FieldPlanSearchResponse,
  PlanListItem,
} from "../types/plan";
import { formatEpochDdMonthYyyy } from "./date-format";

type FieldPlanRow = NonNullable<FieldPlanSearchResponse["FieldPlans"]>[number];
type AssessmentPlanRow = NonNullable<AssessmentPlanSearchResponse["plans"]>[number];
type AmcPlanRow = NonNullable<AmcPlanSearchResponse["AmcPlans"]>[number];

export function toFieldPlanItem(row: FieldPlanRow): PlanListItem {
  return {
    id: row.id,
    name: row.name || "-",
    activities: (row.activities ?? [])
      .filter((activity) => activity.name)
      .map((activity) => ({ name: activity.name! })),
    startDate: formatEpochDdMonthYyyy(row.startDate),
    endDate: formatEpochDdMonthYyyy(row.endDate),
    status: row.status ? row.status.toUpperCase() : "",
  };
}

export function toFieldPlanDetail(row: FieldPlanRow): FieldPlanDetail {
  const geography = row.geographyDetails ?? {};
  return {
    id: row.id,
    name: row.name || "-",
    activityCodes: (row.activities ?? []).flatMap((activity) => (activity.code ? [activity.code] : [])),
    stateCode: geography.state || undefined,
    districtCodes: geography.districts ?? [],
    blockCodes: geography.blocks ?? [],
  };
}

/** An assessment plan without a status is still a draft, as installation-ui shows it. */
export function toAssessmentPlanItem(row: AssessmentPlanRow): PlanListItem {
  return {
    id: row.id,
    name: row.name || "-",
    activities: [{ name: "Assessment", labelKey: "PM_ACTIVITY_ASSESSMENT" }],
    startDate: formatEpochDdMonthYyyy(row.startDate),
    endDate: formatEpochDdMonthYyyy(row.endDate),
    status: row.status || "DRAFT",
    healthFacilitiesCount: row.healthFacilityCount ?? 0,
  };
}

/** Every AMC plan's one activity is AMC itself. */
export function toAmcPlanItem(row: AmcPlanRow): PlanListItem {
  return {
    id: row.id,
    name: row.name || "-",
    activities: [{ name: "AMC" }],
    startDate: formatEpochDdMonthYyyy(row.startDate),
    endDate: formatEpochDdMonthYyyy(row.endDate),
    status: row.status ? row.status.toUpperCase() : "",
  };
}
