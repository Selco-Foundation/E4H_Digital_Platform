import { ACTIVITY_FACILITY_DETAIL_QUERY_KEY, useActivityFacilityDetail, useAuthStore } from "@/shared";
import { hasIrAccess, IR_REVIEWER_ROLE } from "../utils/access";

export const FACILITY_REVIEW_QUERY_KEY = ACTIVITY_FACILITY_DETAIL_QUERY_KEY;

/**
 * One installation as the reviewer sees it: its facts, workflow history and submitted documents.
 * Null when the installation isn't assigned to the reviewer.
 */
export function useFacilityReview(activityFacilityId: string | undefined) {
  const user = useAuthStore((state) => state.user);

  return useActivityFacilityDetail(activityFacilityId, {
    assignedRoles: [IR_REVIEWER_ROLE],
    enabled: hasIrAccess(user?.roles),
  });
}
