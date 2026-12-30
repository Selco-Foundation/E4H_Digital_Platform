import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  FacilityDecision,
  FacilityDecisionBulkResponse,
  PlanFacility,
  PlanFacilitySearchRequest,
  PlanFacilitySearchResponse,
} from "../types/assessment-details";
import type { PlanFacilityDetailResponse } from "../types/assessment-facility-details";
import type { PlanPage } from "./plan";

/** A page of an assessment plan's facilities, narrowed by the filters and a name. */
export async function searchAssessmentFacilities(
  request: PlanFacilitySearchRequest,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<PlanFacilitySearchResponse> {
  const { data } = await apiClient.post<PlanFacilitySearchResponse>(
    "/field-planner/assessment/v1/plan/facility/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      criteria: { ...request, exportAll: false, includeResponseSummary: false },
    },
    { params: { offset: page.offset, limit: page.limit } },
  );
  return data;
}

/** One facility of an assessment plan, with every assessment form submitted for it. */
export async function fetchAssessmentFacilityDetail(
  planFacilityId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<PlanFacilityDetailResponse> {
  const { data } = await apiClient.post<PlanFacilityDetailResponse>(
    "/field-planner/assessment/v1/plan/facility/_detail",
    { RequestInfo: createRequestInfo(accessToken, user), planFacilityId },
  );
  return data;
}

/** Applies a decision to one facility; one it can't apply fails the request. */
export async function updateFacilityDecision(
  decision: FacilityDecision,
  accessToken: string,
  user?: AuthUser | null,
): Promise<{ facility?: PlanFacility | null }> {
  const { data } = await apiClient.post<{ facility?: PlanFacility | null }>(
    "/field-planner/assessment/v1/plan/facility/decision/_update",
    { RequestInfo: createRequestInfo(accessToken, user), ...decision },
  );
  return data;
}

/** Applies one decision to each listed facility; those it can't change come back in `errors`. */
export async function bulkUpdateFacilityDecisions(
  planId: string,
  decisions: FacilityDecision[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<FacilityDecisionBulkResponse> {
  const { data } = await apiClient.post<FacilityDecisionBulkResponse>(
    "/field-planner/assessment/v1/plan/facility/decision/_bulk-update",
    { RequestInfo: createRequestInfo(accessToken, user), planId, decisions },
  );
  return data;
}
