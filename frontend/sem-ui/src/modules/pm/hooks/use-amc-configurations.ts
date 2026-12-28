import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchAmcConfigurations } from "../services/amc";
import type { AmcConfigurationListResult } from "../types/amc-plan";
import { hasPmAccess } from "../utils/access";
import { toAmcConfigurationListItem } from "../utils/amc-configurations";

export const AMC_CONFIGURATIONS_QUERY_KEY = "pm-amc-configurations";

export interface UseAmcConfigurationsOptions {
  pageOffset?: number;
  pageSize?: number;
}

/** Every AMC configuration, one per facility under AMC, a page at a time, as installation-ui lists them. */
export function useAmcConfigurations(options: UseAmcConfigurationsOptions = {}) {
  const { pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_CONFIGURATIONS_QUERY_KEY, stateTenantId, pageOffset, pageSize],
    enabled: Boolean(accessToken && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AmcConfigurationListResult> => {
      const data = await searchAmcConfigurations(
        { tenantId: stateTenantId },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return {
        configurations: (data.AmcConfigurations ?? []).map(toAmcConfigurationListItem),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}
