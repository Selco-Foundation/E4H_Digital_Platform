import { apiClient } from "./client";
import type { AuthUser } from "../stores/auth-store";
import { createRequestInfo } from "./request-info";
import type { AssetSearchResponse } from "../types/asset";

/** The `criteria` of `/asset-registry/v1/asset/_search`. */
export interface AssetSearchCriteria {
  tenantId: string;
  /** The activity facility the assets were installed for. */
  activityFacilityID?: string;
  /** The registry facility the assets stand at, whichever activity installed them. */
  facilityID?: string;
}

export async function searchAssets(
  criteria: AssetSearchCriteria,
  options: { limit?: number; offset?: number },
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssetSearchResponse> {
  const { data } = await apiClient.post<AssetSearchResponse>(
    "/asset-registry/v1/asset/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      criteria,
    },
    {
      params: {
        tenantId: criteria.tenantId,
        limit: options.limit ?? 1000,
        offset: options.offset ?? 0,
      },
    },
  );

  return data;
}
