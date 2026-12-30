import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AmcConfigurationSearchCriteria, AmcConfigurationSearchResponse } from "../types/amc-plan";
import type {
  AmcFacilitySummaryResponse,
  AmcVisitSearchCriteria,
  ScheduledVisitSearchResponse,
} from "../types/amc-visit";
import type { PlanPage } from "./plan";

/** Facilities' AMC numbers so far: the current one, and those completed and lapsed. */
export async function searchAmcFacilitySummaries(
  criteria: { tenantId: string; facilityIds: string[] },
  accessToken: string,
  user?: AuthUser | null,
): Promise<AmcFacilitySummaryResponse> {
  const { data } = await apiClient.post<AmcFacilitySummaryResponse>(
    "/asset-amc/v1/visit/amc-summary/_search",
    { RequestInfo: createRequestInfo(accessToken, user), searchCriteria: criteria },
    { params: { tenantId: criteria.tenantId } },
  );
  return data;
}

/** Scheduled AMC visits: each facility's visits over its AMC. */
export async function searchAmcVisits(
  criteria: AmcVisitSearchCriteria,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<ScheduledVisitSearchResponse> {
  const { data } = await apiClient.post<ScheduledVisitSearchResponse>(
    "/asset-amc/v1/visit/_search",
    { RequestInfo: createRequestInfo(accessToken, user), searchCriteria: criteria },
    { params: { tenantId: criteria.tenantId, offset: page.offset, limit: page.limit } },
  );
  return data;
}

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
