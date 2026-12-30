import type {
  AssessmentFacility,
  AssessmentFacilityFilterQuery,
  AssessmentFilterKey,
  AssessmentFilters,
  AssessmentPlanDetail,
  AssessmentResult,
  AssessmentSummary,
  FacilityDecision,
  FacilityMasterOption,
  MarkResultScenario,
  PlanFacility,
} from "../types/assessment-details";

/** The remote (phone) assessment's statuses, in the filter's order. */
export const REMOTE_STATUS_CODES = [
  "NOT_INITIATED",
  "QUALIFIED",
  "NOT_QUALIFIED",
  "PENDING",
  "PENDING_WRONG_NUMBER",
  "PENDING_NO_ANSWER",
];

/** The on-site assessment's statuses, in the filter's order. */
export const ONSITE_STATUS_CODES = ["NOT_INITIATED", "PENDING", "QUALIFIED", "NOT_QUALIFIED"];

/** A facility's result, in the filter's order. */
export const RESULT_CODES = ["ELIGIBLE", "NOT_ELIGIBLE", "PENDING"];

/** A remote assessment that hasn't reached a verdict: no result can be set yet. */
const REMOTE_PENDING_CODES = ["PENDING", "PENDING_WRONG_NUMBER", "PENDING_NO_ANSWER", "NOT_INITIATED"];

export const EMPTY_ASSESSMENT_FILTERS: AssessmentFilters = {
  category: [],
  facilityType: [],
  district: [],
  block: [],
  remoteStatus: [],
  onSiteStatus: [],
  result: [],
};

const NOT_INITIATED = "NOT_INITIATED";

const isFinalAssessment = (status: string) => status === "QUALIFIED" || status === "NOT_QUALIFIED";
const isFinalResult = (result: string) => result === "ELIGIBLE" || result === "NOT_ELIGIBLE";

export function toAssessmentFacility(facility: PlanFacility): AssessmentFacility {
  return {
    id: facility.planFacilityId,
    name: facility.facilityName ?? "",
    facilityType: facility.facilityType ?? "",
    district: facility.district ?? "",
    block: facility.block ?? "",
    remoteStatus: facility.phoneStatus || NOT_INITIATED,
    onSiteStatus: facility.fieldStatus || NOT_INITIATED,
    result: facility.overallStatus ?? "",
  };
}

export function toAssessmentSummary(plan: AssessmentPlanDetail | null | undefined): AssessmentSummary {
  const metrics = plan?.metrics ?? {};
  return {
    totalFacilities: plan?.healthFacilityCount ?? 0,
    remoteAssessmentDone: metrics.remoteAssessmentDone ?? 0,
    remoteAssessmentTotal: metrics.remoteAssessmentTotal ?? 0,
    onSiteAssessmentDone: metrics.onSiteAssessmentDone ?? 0,
    onSiteAssessmentAssigned: metrics.onSiteAssessmentAssigned ?? 0,
    eligible: metrics.eligible ?? 0,
    notEligible: metrics.notEligible ?? 0,
  };
}

export function isAssessmentPlanClosed(plan: AssessmentPlanDetail | null | undefined): boolean {
  return plan?.status === "CLOSED";
}

/**
 * The plan can be closed, and a field plan made from it, once every facility has a result. Only an
 * active plan can be closed.
 */
export function canCompleteAssessmentPlan(plan: AssessmentPlanDetail | null | undefined): boolean {
  if (plan?.status !== "ACTIVE") return false;
  const summary = toAssessmentSummary(plan);
  return summary.totalFacilities > 0 && summary.eligible + summary.notEligible === summary.totalFacilities;
}

/**
 * A facility can be sent for an on-site assessment once its remote assessment has a verdict, while
 * the on-site one hasn't started and no result is set.
 */
export function canAssignForOnSite(facility: AssessmentFacility): boolean {
  return (
    isFinalAssessment(facility.remoteStatus) && facility.onSiteStatus === NOT_INITIATED && !isFinalResult(facility.result)
  );
}

/**
 * The result goes against both assessments: Not Eligible when both qualified the facility, or
 * Eligible when neither did. Such a result needs a reason.
 */
export function isUnanimousOverride(facility: AssessmentFacility, target: AssessmentResult): boolean {
  const opposite = target === "NOT_ELIGIBLE" ? "QUALIFIED" : "NOT_QUALIFIED";
  return facility.remoteStatus === opposite && facility.onSiteStatus === opposite;
}

/**
 * What marking these facilities with `target` has to do first, checked in this order: refuse while a
 * remote assessment has no verdict; ask one reason when every facility overrides both assessments,
 * or refuse a mix (a bulk decision carries a single reason); warn when an on-site assessment is
 * still pending, or was never started; otherwise just confirm. Overrides come before the warnings
 * because only facilities with both verdicts can be overrides, so a mixed selection would otherwise
 * skip the reason.
 */
export function evaluateMarkResultScenario(
  facilities: AssessmentFacility[],
  target: AssessmentResult,
): MarkResultScenario {
  if (facilities.some((facility) => REMOTE_PENDING_CODES.includes(facility.remoteStatus))) {
    return "BLOCK_REMOTE_PENDING";
  }
  const overrides = facilities.filter((facility) => isUnanimousOverride(facility, target));
  if (overrides.length > 0) {
    return overrides.length === facilities.length ? "REASON_REQUIRED" : "BULK_NOT_SUPPORTED";
  }
  const onSite = (status: string) =>
    facilities.some((facility) => isFinalAssessment(facility.remoteStatus) && facility.onSiteStatus === status);
  if (onSite("PENDING")) return "WARN_ONSITE_PENDING";
  if (onSite(NOT_INITIATED)) return "WARN_ONSITE_NOT_INITIATED";
  return "PROCEED";
}

export function canBulkAssignOnSite(facilities: AssessmentFacility[]): boolean {
  return facilities.length > 0 && facilities.every(canAssignForOnSite);
}

/** Every ticked facility has some other result than `target`. */
export function canBulkMarkResult(facilities: AssessmentFacility[], target: AssessmentResult): boolean {
  return facilities.length > 0 && facilities.every((facility) => facility.result !== target);
}

/** One decision per facility: on-site assignment, or the result with its reason when one was asked. */
export function buildFacilityDecisions(
  ids: string[],
  action: "ASSIGN_ONSITE" | AssessmentResult,
  reason?: string,
): FacilityDecision[] {
  const fields: Omit<FacilityDecision, "planFacilityId"> =
    action === "ASSIGN_ONSITE"
      ? { assignForField: true }
      : { overallStatus: action, ...(reason?.trim() ? { remarks: reason.trim() } : {}) };
  return ids.map((planFacilityId) => ({ planFacilityId, ...fields }));
}

const FILTER_QUERY_KEYS: Record<AssessmentFilterKey, keyof AssessmentFacilityFilterQuery> = {
  category: "facilityCategories",
  facilityType: "facilityTypes",
  district: "districts",
  block: "blocks",
  remoteStatus: "phoneStatuses",
  onSiteStatus: "fieldStatuses",
  result: "overallStatuses",
};

/** The search's and the download's `filters`: only the picked lists. */
export function toFacilityFilterQuery(filters: AssessmentFilters): AssessmentFacilityFilterQuery {
  const query: AssessmentFacilityFilterQuery = {};
  for (const key of Object.keys(FILTER_QUERY_KEYS) as AssessmentFilterKey[]) {
    if (filters[key].length) query[FILTER_QUERY_KEYS[key]] = filters[key];
  }
  return query;
}

export function hasAssessmentFilters(filters: AssessmentFilters): boolean {
  return Object.values(filters).some((codes) => codes.length > 0);
}

/** The types of the picked categories; every type while none is picked. */
export function typesOfCategories(types: FacilityMasterOption[], categoryCodes: string[]): FacilityMasterOption[] {
  return categoryCodes.length
    ? types.filter((type) => type.facilityCategory && categoryCodes.includes(type.facilityCategory))
    : types;
}

/** Drops picked types that no longer belong to a picked category. */
export function pruneFacilityTypes(
  typeCodes: string[],
  types: FacilityMasterOption[],
  categoryCodes: string[],
): string[] {
  const allowed = new Set(typesOfCategories(types, categoryCodes).map((type) => type.code));
  return typeCodes.filter((code) => allowed.has(code));
}

export type AssessmentStatusTone = "approved" | "rejected" | "flagged" | "neutral";

/** Green for a positive verdict, red for a negative one, amber while waiting, grey before it starts. */
export function assessmentStatusTone(code: string): AssessmentStatusTone {
  if (code === "QUALIFIED" || code === "ELIGIBLE") return "approved";
  if (code === "NOT_QUALIFIED" || code === "NOT_ELIGIBLE") return "rejected";
  if (code.startsWith("PENDING")) return "flagged";
  return "neutral";
}
