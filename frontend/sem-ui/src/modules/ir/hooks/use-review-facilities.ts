import { ACTIVITY_FACILITIES_QUERY_KEY, useActivityFacilities, useAuthStore } from "@/shared";
import { hasIrAccess, IR_REVIEWER_ROLE } from "../utils/access";

export const REVIEW_FACILITIES_QUERY_KEY = ACTIVITY_FACILITIES_QUERY_KEY;

export interface UseReviewFacilitiesOptions {
  /** The plan's field plan; nothing is searched until it is known. */
  fieldPlanId?: string;
  activityCode?: string;
  /** Block codes. */
  boundaryCodes?: string[];
  /** Workflow statuses. */
  statuses?: string[];
  /** Partial, case-insensitive match on the facility name. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
}

/** One page of a plan's installations assigned to the reviewer, as installation-ui's QC worklist lists them. */
export function useReviewFacilities(options: UseReviewFacilitiesOptions) {
  const { activityCode, ...rest } = options;
  const user = useAuthStore((state) => state.user);

  return useActivityFacilities({
    ...rest,
    activityCodes: activityCode ? [activityCode] : undefined,
    assignedRoles: [IR_REVIEWER_ROLE],
    enabled: hasIrAccess(user?.roles),
  });
}
