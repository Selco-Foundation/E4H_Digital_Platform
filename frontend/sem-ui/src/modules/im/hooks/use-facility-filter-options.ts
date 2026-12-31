import { searchFacilities, translateOr, useAuthStore, useTranslate, type FacilitySearchCriteria } from "@/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { hasRole, IM_SCOPE_ROLES } from "../utils/access";
import type { FilterOption } from "../utils/inbox-filter-options";

export const FACILITY_PAGE_SIZE = 50;

/** The Facility filter's O&M-ready facilities, one page at a time as the list is scrolled. */
export function useFacilityFilterOptions({
  boundaryCriteria,
  searchText,
  enabled,
}: {
  boundaryCriteria: Pick<FacilitySearchCriteria, "state" | "district" | "block"> | undefined;
  searchText: string;
  enabled: boolean;
}) {
  const { t } = useTranslate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  // Only held roles: the facility service refuses a request naming any other.
  const actingRoles = IM_SCOPE_ROLES.filter((role) => hasRole(user?.roles, role));

  const query = useInfiniteQuery({
    queryKey: ["im-facility-filter-options", employeeTenantId, boundaryCriteria, searchText, actingRoles],
    enabled: enabled && Boolean(accessToken && employeeTenantId && boundaryCriteria),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      searchFacilities(
        {
          tenantId: [employeeTenantId!],
          isOnmReady: true,
          ...boundaryCriteria,
          ...(searchText ? { searchText } : {}),
          sortBy: "facilityName",
          sortOrder: "asc",
          limit: FACILITY_PAGE_SIZE,
          offset: pageParam,
        },
        actingRoles,
        accessToken!,
        user,
      ),
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((count, page) => count + (page.facilities?.length ?? 0), 0);
      return lastPage.facilities?.length && loaded < (lastPage.totalCount ?? 0) ? loaded : undefined;
    },
  });

  const byCode = new Map<string, FilterOption>();
  for (const page of query.data?.pages ?? []) {
    for (const { boundaryCode, facility_name } of page.facilities ?? []) {
      if (!boundaryCode) continue;
      const key = `Boundary_${boundaryCode}`;
      byCode.set(boundaryCode, { value: boundaryCode, label: translateOr(t, key, facility_name ?? boundaryCode) });
    }
  }

  return {
    options: [...byCode.values()],
    hasMore: query.hasNextPage,
    isLoading: query.isLoading,
    isLoadingMore: query.isFetchingNextPage,
    isError: query.isError,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
  };
}
