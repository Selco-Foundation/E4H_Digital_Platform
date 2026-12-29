import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchFacilities } from "../services/facility";
import { hasFaAccess } from "../utils/access";
import { toFacilityListCriteria, toFacilityRow, type FacilityListRouteSearch } from "../utils/facility-list";

/** One page of the facilities the user may see, narrowed by the search and filters. */
export function useFacilities(filters: FacilityListRouteSearch) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const criteria = toFacilityListCriteria(filters);

  return useQuery({
    queryKey: ["fa-facilities", criteria],
    enabled: Boolean(accessToken) && hasFaAccess(user?.roles),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await searchFacilities(criteria, accessToken!, user);
      return { facilities: (data.facilities ?? []).map(toFacilityRow), totalCount: data.totalCount ?? 0 };
    },
  });
}

/** One facility as the API stores it, or null when there is none with this id that the user may see. */
export function useFacilityRecord(facilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-facility", facilityId],
    enabled: Boolean(accessToken && facilityId),
    queryFn: async () => {
      const data = await searchFacilities({ tenantId: [tenantId()], facilityIds: [facilityId] }, accessToken!, user);
      return data.facilities?.[0] ?? null;
    },
  });
}
