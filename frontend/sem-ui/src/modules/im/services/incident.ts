import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { CreateIncidentResponse } from "../types/create-incident";
import type { UpdateIncidentResponse } from "../types/incident-details";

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

/** Takes a workflow action on an E4H ticket (reopen…). The body is `{incident, workflow}`; errors are thrown. */
export async function updateIncident(
  body: Record<string, unknown>,
  tenantId: string,
  accessToken: string,
  user: AuthUser | null | undefined,
): Promise<UpdateIncidentResponse> {
  const { data } = await apiClient.post<UpdateIncidentResponse>(
    "/im-services/v2/request/_update",
    { RequestInfo: createRequestInfo(accessToken, user), ...body },
    { params: { tenantId } },
  );
  return data;
}
