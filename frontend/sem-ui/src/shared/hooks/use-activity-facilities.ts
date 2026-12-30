import { useQuery } from "@tanstack/react-query";
import { searchActivityFacilities } from "../api/activity-facility";
import { useAuthStore } from "../stores/auth-store";
import type { FacilityReviewDetail } from "../types/facility-review";
import type { ReviewFacilitySearchResult } from "../types/activity-facility";
import { toReviewFacility } from "../utils/activity-review/facility-mapping";
import { toFacilityReviewDetail } from "../utils/activity-review/facility-review-mapping";

export const ACTIVITY_FACILITIES_QUERY_KEY = "activity-facilities";
export const ACTIVITY_FACILITY_DETAIL_QUERY_KEY = "activity-facility-detail";

export interface UseActivityFacilitiesOptions {
  /** The field plan; nothing is searched until it is known. */
  fieldPlanId?: string;
  activityCodes?: string[];
  /** Block codes. */
  boundaryCodes?: string[];
  /** Workflow statuses. */
  statuses?: string[];
  /** Partial, case-insensitive match on the facility name. */
  searchText?: string;
  /** Only installations the user acts on through these roles. */
  assignedRoles?: string[];
  pageOffset?: number;
  pageSize?: number;
  /** The calling module's own access check. */
  enabled: boolean;
}

/** One page of a field plan's installations. */
export function useActivityFacilities(options: UseActivityFacilitiesOptions) {
  const {
    fieldPlanId,
    activityCodes,
    boundaryCodes,
    statuses,
    searchText,
    assignedRoles,
    pageOffset = 0,
    pageSize = 10,
    enabled: allowed,
  } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  return useQuery({
    queryKey: [
      ACTIVITY_FACILITIES_QUERY_KEY,
      employeeTenantId,
      fieldPlanId,
      activityCodes,
      boundaryCodes,
      statuses,
      searchText,
      assignedRoles,
      pageOffset,
      pageSize,
    ],
    enabled: Boolean(accessToken && employeeTenantId && fieldPlanId && allowed),
    queryFn: async (): Promise<ReviewFacilitySearchResult> => {
      const data = await searchActivityFacilities(
        {
          tenantId: employeeTenantId!,
          ...(assignedRoles?.length ? { assignedRoles } : {}),
          fieldPlanIds: [fieldPlanId!],
          ...(activityCodes?.length ? { activityCodes } : {}),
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

/**
 * One installation: its facts, workflow history and submitted documents. Null when the search
 * doesn't return it (with `assignedRoles`, when it isn't assigned to the user).
 */
export function useActivityFacilityDetail(
  activityFacilityId: string | undefined,
  { assignedRoles, enabled: allowed }: { assignedRoles?: string[]; enabled: boolean },
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  return useQuery({
    queryKey: [ACTIVITY_FACILITY_DETAIL_QUERY_KEY, employeeTenantId, activityFacilityId, assignedRoles],
    enabled: Boolean(accessToken && employeeTenantId && activityFacilityId && allowed),
    queryFn: async (): Promise<FacilityReviewDetail | null> => {
      const data = await searchActivityFacilities(
        {
          tenantId: employeeTenantId!,
          ids: [activityFacilityId!],
          ...(assignedRoles?.length ? { assignedRoles } : {}),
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
