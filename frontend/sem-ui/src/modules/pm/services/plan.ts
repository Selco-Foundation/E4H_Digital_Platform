import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AmcPlanSearchResponse, AssessmentPlanSearchResponse, FieldPlanSearchResponse } from "../types/plan";

export interface PlanPage {
  limit: number;
  offset: number;
}

/** The `FieldPlans` criteria of `/field-planner/v1/field-plans/_search`. */
export interface FieldPlanSearchCriteria {
  tenantId: string;
  projectIds?: string[];
  ids?: string[];
  /** Partial, case-insensitive match on the plan's name. */
  searchText?: string;
}

export async function searchFieldPlans(
  criteria: FieldPlanSearchCriteria,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<FieldPlanSearchResponse> {
  const { data } = await apiClient.post<FieldPlanSearchResponse>(
    "/field-planner/v1/field-plans/_search",
    { RequestInfo: createRequestInfo(accessToken, user), FieldPlans: criteria },
    { params: { tenantId: criteria.tenantId, offset: page.offset, limit: page.limit } },
  );

  return data;
}

/** The `criteria` of `/field-planner/assessment/v1/plan/_search`. */
export interface AssessmentPlanSearchCriteria {
  tenantId: string;
  projectId?: string;
  ids?: string[];
}

export async function searchAssessmentPlans(
  criteria: AssessmentPlanSearchCriteria,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AssessmentPlanSearchResponse> {
  const { data } = await apiClient.post<AssessmentPlanSearchResponse>(
    "/field-planner/assessment/v1/plan/_search",
    { RequestInfo: createRequestInfo(accessToken, user), criteria },
    { params: { offset: page.offset, limit: page.limit } },
  );

  return data;
}

/** The `searchCriteria` of `/asset-amc/v1/amc-plan/_search`. */
export interface AmcPlanSearchCriteria {
  tenantId: string;
  projectIds?: string[];
  ids?: string[];
}

export async function searchAmcPlans(
  criteria: AmcPlanSearchCriteria,
  page: PlanPage,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AmcPlanSearchResponse> {
  const { data } = await apiClient.post<AmcPlanSearchResponse>(
    "/asset-amc/v1/amc-plan/_search",
    { RequestInfo: createRequestInfo(accessToken, user), searchCriteria: criteria },
    { params: { tenantId: criteria.tenantId, offset: page.offset, limit: page.limit } },
  );

  return data;
}
