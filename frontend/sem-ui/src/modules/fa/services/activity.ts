import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  ActivitySearchCriteria,
  ActivitySearchResponse,
  AmcAssetResponse,
  AmcConfigurationResponse,
  AmcSearchCriteria,
  AmcVisitResponse,
  AssetRecord,
  AssetSearchCriteria,
} from "../types/activity";
import type { AssessmentFacilityResponse } from "../types/assessment";

interface PageOptions {
  limit: number;
  offset: number;
}

const pageParams = (options: PageOptions) => ({ params: { tenantId: tenantId(), ...options } });

export async function searchActivities(
  criteria: ActivitySearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<ActivitySearchResponse> {
  const { data } = await apiClient.post<ActivitySearchResponse>(
    "/activity/v1/activities/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      ActivityFacility: { tenantId: tenantId(), ...criteria },
    },
    pageParams(options),
  );

  return data;
}

export async function searchAssets(
  criteria: AssetSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssetRecord[]> {
  const { data } = await apiClient.post<AssetRecord[]>(
    "/asset-registry/v1/asset/_search",
    { RequestInfo: createRequestInfo(accessToken, user), criteria: { tenantId: tenantId(), ...criteria } },
    pageParams(options),
  );

  return data;
}

/** The three asset-amc searches take the same request. */
async function searchAmc<TResponse>(
  resource: "configuration" | "asset" | "visit",
  criteria: AmcSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<TResponse> {
  const { data } = await apiClient.post<TResponse>(
    `/asset-amc/v1/${resource}/_search`,
    { RequestInfo: createRequestInfo(accessToken, user), searchCriteria: { tenantId: tenantId(), ...criteria } },
    pageParams(options),
  );

  return data;
}

export function searchAmcConfigurations(
  criteria: AmcSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
) {
  return searchAmc<AmcConfigurationResponse>("configuration", criteria, options, accessToken, user);
}

export function searchAmcAssets(
  criteria: AmcSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
) {
  return searchAmc<AmcAssetResponse>("asset", criteria, options, accessToken, user);
}

export function searchAmcVisits(
  criteria: AmcSearchCriteria,
  options: PageOptions,
  accessToken: string,
  user?: AuthUser | null,
) {
  return searchAmc<AmcVisitResponse>("visit", criteria, options, accessToken, user);
}

export async function fetchAssessmentFacility(
  planFacilityId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentFacilityResponse> {
  const { data } = await apiClient.post<AssessmentFacilityResponse>(
    "/field-planner/assessment/v1/plan/facility/_detail",
    { RequestInfo: createRequestInfo(accessToken, user), tenantId: tenantId(), planFacilityId },
  );

  return data;
}
