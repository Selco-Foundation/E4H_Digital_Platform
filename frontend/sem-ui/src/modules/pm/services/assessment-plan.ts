import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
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
