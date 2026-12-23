import { useQuery } from "@tanstack/react-query";
import { searchAssets } from "../api/asset";
import { fetchFileUrls } from "../api/filestore";
import { useAuthStore } from "../stores/auth-store";
import type { ReviewAssetGroup } from "../types/facility-review";
import { assetImageFileStoreIds, toAssetGroups } from "../utils/activity-review/asset-mapping";

/**
 * The assets the field team registered at the installation, one group per asset type. `enabled` is
 * the calling module's own access check.
 */
export function useFacilityAssets(activityFacilityId: string | undefined, { enabled: allowed }: { enabled: boolean }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const enabled = Boolean(accessToken && employeeTenantId && activityFacilityId && allowed);

  return useQuery({
    queryKey: ["facility-assets", employeeTenantId, activityFacilityId],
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
