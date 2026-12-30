import { useAuthStore, useJurisdictionStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchRegistryFacilities } from "../services/facility-registry";
import type { FacilityListResult, FacilityRegistryFilters } from "../types/facility-registry";
import { hasPmAccess } from "../utils/access";
import { toFacilityListItem } from "../utils/facility-registry";

export const FACILITIES_QUERY_KEY = "pm-facilities";

export interface UseFacilitiesOptions {
  filters: FacilityRegistryFilters;
  /** Partial, case-insensitive match on the name, HFR ID, NIN ID or PoC username. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
}

/**
 * The registered facilities in the user's area, narrowed by the picked places and the search, a
 * page at a time. With nothing picked no place is sent: the server scopes the list to the user's
 * area itself, as installation-ui leaves it to.
 */
export function useFacilities(options: UseFacilitiesOptions) {
  const { filters, searchText, pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  // In the key, not the request: the server scopes by the user's grants and the roles each was
  // made for, so a changed grant must fetch again even though nothing sent changes.
  const jurisdictions = useJurisdictionStore((state) => state.hrmsUser?.jurisdictions);

  return useQuery({
    queryKey: [FACILITIES_QUERY_KEY, employeeTenantId, filters, searchText, pageOffset, pageSize, jurisdictions],
    enabled: Boolean(accessToken && employeeTenantId && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FacilityListResult> => {
      const data = await searchRegistryFacilities(
        {
          tenantId: [employeeTenantId!],
          limit: pageSize,
          offset: pageOffset,
          ...(filters.state.length ? { state: filters.state } : {}),
          ...(filters.district.length ? { district: filters.district } : {}),
          ...(filters.block.length ? { block: filters.block } : {}),
          ...(filters.facility.length ? { boundaryCodes: filters.facility } : {}),
          ...(searchText ? { searchText } : {}),
        },
        accessToken!,
        user,
      );
      return { facilities: (data.facilities ?? []).map(toFacilityListItem), totalCount: data.totalCount ?? 0 };
    },
  });
}
