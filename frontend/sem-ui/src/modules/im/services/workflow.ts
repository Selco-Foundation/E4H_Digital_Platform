import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { WorkflowProcessSearchResponse } from "../types/incident-details";

export async function searchWorkflowProcess(
  tenantId: string,
  businessId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<WorkflowProcessSearchResponse> {
  const { data } = await apiClient.post<WorkflowProcessSearchResponse>(
    "/im-services/v2/process/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
    },
    {
      params: {
        tenantId,
        businessIds: businessId,
        history: true,
        isStateLevelCall: false,
      },
    },
  );

  return data;
}
