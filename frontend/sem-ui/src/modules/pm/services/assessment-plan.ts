import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AssessmentPlanDetailResponse } from "../types/assessment-details";
import type { AssessmentPlanUpsertRequest, AssessmentPlanUpsertResponse } from "../types/assessment-plan";

/** Creates a draft assessment plan. */
export async function createAssessmentPlan(
  request: AssessmentPlanUpsertRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentPlanUpsertResponse> {
  const { data } = await apiClient.post<AssessmentPlanUpsertResponse>("/field-planner/assessment/v1/plan/_create", {
    RequestInfo: createRequestInfo(accessToken, user),
    plan: request.plan,
  });
  return data;
}

/** One plan with its assessment counts and assessors. */
export async function fetchAssessmentPlanDetail(
  planId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentPlanDetailResponse> {
  const { data } = await apiClient.post<AssessmentPlanDetailResponse>("/field-planner/assessment/v1/plan/_detail", {
    RequestInfo: createRequestInfo(accessToken, user),
    planId,
  });
  return data;
}

/** Closes an active plan once every facility has a result. */
export async function markAssessmentPlanComplete(
  planId: string,
  planTenantId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentPlanDetailResponse> {
  const { data } = await apiClient.post<AssessmentPlanDetailResponse>(
    "/field-planner/assessment/v1/plan/_mark-complete",
    { RequestInfo: createRequestInfo(accessToken, user), planId, tenantId: planTenantId },
  );
  return data;
}

/** Updates an assessment plan, and with `assessors` replaces who assesses it. */
export async function updateAssessmentPlan(
  request: AssessmentPlanUpsertRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentPlanUpsertResponse> {
  const { data } = await apiClient.post<AssessmentPlanUpsertResponse>("/field-planner/assessment/v1/plan/_update", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...request,
  });
  return data;
}
