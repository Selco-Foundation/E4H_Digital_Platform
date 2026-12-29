import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ASSET_LIMIT, MASTER_STALE_MS } from "../constants/config";
import { searchAssets } from "../services/activity";
import type { AssetSearchCriteria } from "../types/activity";
import type { CodeName } from "../types/facility";
import { toAsset } from "../utils/assets";

/** The assets matching `criteria`, which names a facility or one activity at it. */
export function useAssets(criteria: AssetSearchCriteria) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-assets", criteria],
    enabled: Boolean(accessToken),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const records = await searchAssets(criteria, { limit: ASSET_LIMIT, offset: 0 }, accessToken!, user);
      return (records ?? []).map(toAsset);
    },
  });
}

export function useAssetTypes() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-asset-types", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: MASTER_STALE_MS,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(tenantId(), "asset-registry", ["AssetTypeSchema"], accessToken!, user);
      const schemas = (masters.AssetTypeSchema ?? []) as Array<{ AssetType?: CodeName[] }>;
      return schemas[0]?.AssetType ?? [];
    },
  });
}
