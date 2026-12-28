import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AmcConfigurationSearchCriteria, AmcConfigurationSearchResponse } from "../types/amc-plan";
import type { PlanPage } from "./plan";

/** AMC configurations: one per facility of an AMC plan, each with the plan's places and users. */
export async function searchAmcConfigurations(
  criteria: AmcConfigurationSearchCriteria,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AmcConfigurationSearchResponse> {
  const { data } = await apiClient.post<AmcConfigurationSearchResponse>(
    "/asset-amc/v1/configuration/_search",
    { RequestInfo: createRequestInfo(accessToken, user), searchCriteria: criteria },
    { params: { tenantId: criteria.tenantId, offset: page.offset, limit: page.limit } },
  );
  return data;
}
