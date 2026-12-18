import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchActivityFacilities } from "../services/activity-facility";
import type { FacilityReviewDetail } from "../types/facility-review";
import { hasIrAccess, IR_REVIEWER_ROLE } from "../utils/access";
import { toFacilityReviewDetail } from "../utils/facility-review-mapping";

export const FACILITY_REVIEW_QUERY_KEY = "ir-facility-review";

/**
 * One installation as the reviewer sees it: its facts, workflow history and submitted documents.
 * Null when the installation isn't assigned to the reviewer.
 */
export function useFacilityReview(activityFacilityId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const enabled = Boolean(accessToken && employeeTenantId && activityFacilityId && hasIrAccess(user?.roles));

  return useQuery({
    queryKey: [FACILITY_REVIEW_QUERY_KEY, employeeTenantId, activityFacilityId],
    enabled,
    queryFn: async (): Promise<FacilityReviewDetail | null> => {
      const data = await searchActivityFacilities(
        {
          tenantId: employeeTenantId!,
          ids: [activityFacilityId!],
          assignedRoles: [IR_REVIEWER_ROLE],
        },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const row = data.facility?.[0];
      return row ? toFacilityReviewDetail(row) : null;
    },
  });
}
