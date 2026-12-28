import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  FacilityDecision,
  FacilityDecisionBulkResponse,
  PlanFacilitySearchRequest,
  PlanFacilitySearchResponse,
} from "../types/assessment-details";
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
