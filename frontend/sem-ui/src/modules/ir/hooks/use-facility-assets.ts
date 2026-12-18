import { fetchFileUrls, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchAssets } from "../services/asset";
import type { ReviewAssetGroup } from "../types/facility-review";
import { hasIrAccess } from "../utils/access";
import { assetImageFileStoreIds, toAssetGroups } from "../utils/asset-mapping";

/** The assets the field team registered at the installation, one group per asset type. */
export function useFacilityAssets(activityFacilityId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const enabled = Boolean(accessToken && employeeTenantId && activityFacilityId && hasIrAccess(user?.roles));

  return useQuery({
    queryKey: ["ir-facility-assets", employeeTenantId, activityFacilityId],
    enabled,
    queryFn: async (): Promise<ReviewAssetGroup[]> => {
      const assets = await searchAssets(
        { tenantId: employeeTenantId!, activityFacilityID: activityFacilityId! },
        { limit: 1000, offset: 0 },
        accessToken!,
        user,
      );
      const list = Array.isArray(assets) ? assets : [];

      const fileStoreIds = [...new Set(list.flatMap(assetImageFileStoreIds))];
      const urls = await fetchFileUrls(fileStoreIds, employeeTenantId!, accessToken!, user);
      const urlsByFileStoreId: Record<string, string> = {};
      for (const entry of urls.fileStoreIds ?? []) {
        if (entry.id && entry.url) {
          urlsByFileStoreId[entry.id] = entry.url;
        }
      }

      return toAssetGroups(list, urlsByFileStoreId);
    },
  });
}
