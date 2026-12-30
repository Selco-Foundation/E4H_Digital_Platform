import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  FieldPlanTemplateResponse,
  FieldPlanUpsertRequest,
  FieldPlanUpsertResponse,
  IccTemplateResponse,
  SystemTypeCapacityResponse,
} from "../types/field-plan";

export async function createFieldPlan(
  request: FieldPlanUpsertRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<FieldPlanUpsertResponse> {
  const { data } = await apiClient.post<FieldPlanUpsertResponse>("/field-planner/v1/field-plans/_create", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...request,
  });
  return data;
}

export async function updateFieldPlan(
  request: FieldPlanUpsertRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<FieldPlanUpsertResponse> {
  const { data } = await apiClient.post<FieldPlanUpsertResponse>("/field-planner/v1/field-plans/_update", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...request,
  });
  return data;
}

/** The distinct system type, capacity and rectification combinations of the plan's facilities. */
export async function searchFieldPlanSystemTypeCapacities(
  fieldPlanId: string,
  tenantId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<SystemTypeCapacityResponse> {
  const { data } = await apiClient.post<SystemTypeCapacityResponse>(
    "/field-planner/v1/field-plans/facility/system_type_capacity/_search",
    { RequestInfo: createRequestInfo(accessToken, user), FieldPlanFacility: { fieldPlanId: [fieldPlanId] } },
    { params: { tenantId, limit: 1000, offset: 0, includeDeleted: false } },
  );
  return data;
}

/** The ICC templates already filled in for the plan. */
export async function searchFieldPlanTemplates(
  fieldPlanId: string,
  tenantId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<FieldPlanTemplateResponse> {
  const { data } = await apiClient.post<FieldPlanTemplateResponse>(
    "/field-planner/v1/field-plan-templates/_search",
    { RequestInfo: createRequestInfo(accessToken, user), FieldPlanTemplate: { fieldPlanId: [fieldPlanId], tenantId } },
    { params: { tenantId, limit: 1000, offset: 0 } },
  );
  return data;
}

/** The blank ICC templates of one system type. */
export async function searchIccTemplates(
  systemType: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<IccTemplateResponse> {
  const { data } = await apiClient.post<IccTemplateResponse>("/field-planner/v1/field-plans/icc-report/_search", {
    RequestInfo: createRequestInfo(accessToken, user),
    systemType,
  });
  return data;
}
