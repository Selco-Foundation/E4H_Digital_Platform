import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

export interface TicketAssigneeSearch {
  tenantId: string;
  /** Comma-separated role codes. */
  roles: string;
  boundaryCodes?: string;
}

export interface HrmsEmployeeSearchResponse {
  Employees?: Array<{ user?: { uuid?: string; userName?: string; name?: string } }>;
}

/**
 * The active employees with these roles in the ticket's facility, as micro-ui's assign list
 * searches them (on the ticket's own tenant, only inside the boundary).
 */
export async function searchTicketAssignees(
  criteria: TicketAssigneeSearch,
  accessToken: string,
  user: AuthUser | null | undefined,
): Promise<HrmsEmployeeSearchResponse> {
  const { data } = await apiClient.post<HrmsEmployeeSearchResponse>(
    "/egov-hrms/employees/_search",
    { RequestInfo: createRequestInfo(accessToken, user) },
    { params: { ...criteria, isActive: true, searchOnlyInBoundary: true } },
  );
  return data;
}
