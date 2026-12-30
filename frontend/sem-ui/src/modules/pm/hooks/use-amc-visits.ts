import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchAmcVisits } from "../services/amc";
import type { AmcVisitListResult } from "../types/amc-visit";
import { hasPmAccess } from "../utils/access";
import { toAmcVisitListItem, toAmcVisitStatusQuery } from "../utils/amc-visits";

export const AMC_VISITS_QUERY_KEY = "pm-amc-visits";

export interface UseAmcVisitsOptions {
  configurationId: string | undefined;
  /** Picked status filter codes (`AMC_VISIT_STATUS_FILTER_CODES`); none means every visit. */
  statuses: string[];
  /** Partial, case-insensitive match. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
}

/** One facility's AMC visits, filtered by status and searched, a page at a time, as installation-ui lists them. */
export function useAmcVisits(options: UseAmcVisitsOptions) {
  const { configurationId, statuses, searchText, pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();
  const statusQuery = toAmcVisitStatusQuery(statuses);

  return useQuery({
    queryKey: [AMC_VISITS_QUERY_KEY, stateTenantId, configurationId, statusQuery, searchText, pageOffset, pageSize],
    enabled: Boolean(accessToken && configurationId && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AmcVisitListResult> => {
      const data = await searchAmcVisits(
        {
          tenantId: stateTenantId,
          amcConfigurationIds: [configurationId!],
          ...(statusQuery.length ? { statuses: statusQuery } : {}),
          ...(searchText ? { searchText } : {}),
        },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return { visits: (data.ScheduledVisits ?? []).map(toAmcVisitListItem), totalCount: data.TotalCount ?? 0 };
    },
  });
}
