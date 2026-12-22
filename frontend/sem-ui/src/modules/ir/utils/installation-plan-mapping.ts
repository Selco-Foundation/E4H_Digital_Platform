import type { ActivityAssignment, InstallationPlan } from "../types/installation-plan";
import { formatEpochMmDdYyyy } from "./date-format";

const STATUS_APPROVED = "APPROVED_BY_QC_SPOC";
const STATUS_PENDING_REVIEW = "SUBMITTED_BY_SUPERVISOR";

const STATUS_UNASSIGNED = "SCHEDULED";

/** Facilities not yet given to field staff. */
export function unassignedFacilitiesCount(statusCounts: Record<string, number>): number {
  return statusCounts[STATUS_UNASSIGNED] ?? 0;
}

/** Facilities in any status past scheduling. */
export function assignedFacilitiesCount(statusCounts: Record<string, number>): number {
  return Object.entries(statusCounts)
    .filter(([status]) => status !== STATUS_UNASSIGNED)
    .reduce((sum, [, count]) => sum + count, 0);
}

export function toInstallationPlan(row: ActivityAssignment): InstallationPlan {
  const facilitiesCount = row.additionalDetails?.countFieldPlanFacilities ?? 0;
  const statusCounts: Record<string, number> = {};
  for (const entry of row.additionalDetails?.statusAgregation ?? []) {
    statusCounts[entry.status] = entry.occurrences;
  }
  const approvedCount = statusCounts[STATUS_APPROVED] ?? 0;
  // The aggregation can count one facility more than once (rejected, then approved), so the rate
  // is capped at 100.
  const completionRate =
    facilitiesCount > 0 ? Math.min(100, Math.ceil((approvedCount / facilitiesCount) * 100)) : 0;

  return {
    id: row.id,
    name: row.fieldPlan?.name ?? "",
    fieldPlanId: row.fieldPlan?.id ?? row.fieldPlanId,
    activityType: row.activityName,
    activityId: row.activityId,
    activityCode: row.activityCode,
    facilitiesCount,
    startDate: formatEpochMmDdYyyy(row.startDate),
    endDate: formatEpochMmDdYyyy(row.endDate),
    completionRate,
    pendingReviewCount: statusCounts[STATUS_PENDING_REVIEW] ?? 0,
    statusCounts,
    stateBoundaryCode: row.fieldPlan?.geographyDetails?.state,
  };
}
