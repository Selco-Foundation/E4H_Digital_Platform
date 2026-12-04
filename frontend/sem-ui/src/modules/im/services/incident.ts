import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { CreateIncidentResponse } from "../types/create-incident";

/** Raises an E4H ticket. The payload is built by `buildRaiseTicketPayload`; errors are thrown. */
export async function submitIncident(
  payload: Record<string, unknown>,
  tenantId: string,
  accessToken: string,
  user: AuthUser | null | undefined,
): Promise<CreateIncidentResponse> {
  const { data } = await apiClient.post<CreateIncidentResponse>(
    "/im-services/v2/request/_create",
    { RequestInfo: createRequestInfo(accessToken, user), ...payload },
    { params: { tenantId } },
  );
  return data;
}
