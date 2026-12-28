import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchAmcConfigurations } from "../services/amc";
import type { AmcConfigurationListItem, AmcConfigurationListResult } from "../types/amc-plan";
import { hasPmAccess } from "../utils/access";
import { toAmcConfigurationListItem } from "../utils/amc-configurations";

export const AMC_CONFIGURATIONS_QUERY_KEY = "pm-amc-configurations";

export interface UseAmcConfigurationsOptions {
  /** Partial, case-insensitive match on the facility's name or the project's name or number. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
}

/** Every AMC configuration, one per facility under AMC, searched and a page at a time. */
export function useAmcConfigurations(options: UseAmcConfigurationsOptions = {}) {
  const { searchText, pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_CONFIGURATIONS_QUERY_KEY, stateTenantId, searchText, pageOffset, pageSize],
    enabled: Boolean(accessToken && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AmcConfigurationListResult> => {
      const data = await searchAmcConfigurations(
        { tenantId: stateTenantId, ...(searchText ? { searchText } : {}) },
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

/** One AMC configuration by id, as a list row; null when it isn't found. */
export function useAmcConfigurationItem(configurationId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_CONFIGURATIONS_QUERY_KEY, stateTenantId, "item", configurationId],
    enabled: Boolean(accessToken && configurationId && hasPmAccess(user?.roles)),
    queryFn: async (): Promise<AmcConfigurationListItem | null> => {
      const data = await searchAmcConfigurations(
        { tenantId: stateTenantId, ids: [configurationId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const row = data.AmcConfigurations?.[0];
      return row ? toAmcConfigurationListItem(row) : null;
    },
  });
}
