import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchActivityFacilities } from "../services/activity-facility";
import type { ReviewFacilitySearchResult } from "../types/activity-facility";
import { hasIrAccess, IR_REVIEWER_ROLE } from "../utils/access";
import { toReviewFacility } from "../utils/facility-mapping";

export const REVIEW_FACILITIES_QUERY_KEY = "ir-review-facilities";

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

/** One page of a plan's installations, as installation-ui's QC worklist lists them. */
export function useReviewFacilities(options: UseReviewFacilitiesOptions) {
  const { fieldPlanId, activityCode, boundaryCodes, statuses, searchText, pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const enabled = Boolean(accessToken && employeeTenantId && fieldPlanId && hasIrAccess(user?.roles));

  return useQuery({
    queryKey: [
      REVIEW_FACILITIES_QUERY_KEY,
      employeeTenantId,
      fieldPlanId,
      activityCode,
      boundaryCodes,
      statuses,
      searchText,
      pageOffset,
      pageSize,
    ],
    enabled,
    queryFn: async (): Promise<ReviewFacilitySearchResult> => {
      const data = await searchActivityFacilities(
        {
          tenantId: employeeTenantId!,
          assignedRoles: [IR_REVIEWER_ROLE],
          fieldPlanIds: [fieldPlanId!],
          ...(activityCode ? { activityCodes: [activityCode] } : {}),
          ...(boundaryCodes ? { boundaryCodes } : {}),
          ...(statuses?.length ? { statuses } : {}),
          ...(searchText ? { searchText } : {}),
        },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );

      return {
        facilities: (data.facility ?? []).map(toReviewFacility),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}
