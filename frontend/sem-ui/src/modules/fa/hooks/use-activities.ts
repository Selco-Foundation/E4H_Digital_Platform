import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MASTER_STALE_MS } from "../constants/config";
import { searchActivities } from "../services/activity";
import type { CodeName } from "../types/facility";
import { toActivityRow } from "../utils/activities";

interface UseFacilityActivitiesOptions {
  facilityId: string;
  activityCodes: string[];
  pageOffset: number;
  pageSize: number;
}

/** One page of the work done at a facility. */
export function useFacilityActivities({ facilityId, activityCodes, pageOffset, pageSize }: UseFacilityActivitiesOptions) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-activities", facilityId, activityCodes, pageOffset, pageSize],
    enabled: Boolean(accessToken && facilityId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await searchActivities(
        { facilityIds: [facilityId], ...(activityCodes.length ? { activityCodes } : {}) },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return {
        activities: (data.facility ?? []).map((row) => toActivityRow(row.activityFacility)),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}

/** The activity types to filter by. Not AMC, which has its own tab. */
export function useActivityTypes() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-activity-types", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: MASTER_STALE_MS,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(tenantId(), "common-masters", ["Activities"], accessToken!, user);
      return ((masters.Activities ?? []) as CodeName[]).filter(({ code }) => code !== "AMC");
    },
  });
}
