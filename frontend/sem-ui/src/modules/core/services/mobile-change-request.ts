import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

const MOBILE_CHANGE_REQUEST_BASE = "/facility-service/v2/facility/mobile-change-request";

export interface CreateMobileChangeRequestCriteria {
  tenantId: string;
  newMobileNumber: string;
}

/**
 * POST .../mobile-change-request/_create -> { MobileChangeRequests: [...] }
 *
 * The backend reads only `newMobileNumber`; the user, facility and current
 * number are derived server-side from the caller's userInfo. The gateway also
 * needs `tenantId` inside `MobileChangeRequest`. Same contract as micro-ui's
 * `FacilityService.createMobileChangeRequest`.
 */
export async function createMobileChangeRequest(
  criteria: CreateMobileChangeRequestCriteria,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post(`${MOBILE_CHANGE_REQUEST_BASE}/_create`, {
    RequestInfo: createRequestInfo(accessToken, user),
    MobileChangeRequest: criteria,
  });
  return data;
}

export interface SearchMobileChangeRequestCriteria {
  tenantId: string;
  limit?: number;
  offset?: number;
}

/**
 * POST .../mobile-change-request/_search -> { MobileChangeRequests: [...], totalCount }
 *
 * A non-CRM caller always gets only their own requests, newest first. Same
 * contract as micro-ui's `FacilityService.searchMobileChangeRequests`.
 */
export async function searchMobileChangeRequests(
  criteria: SearchMobileChangeRequestCriteria,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post(`${MOBILE_CHANGE_REQUEST_BASE}/_search`, {
    RequestInfo: createRequestInfo(accessToken, user),
    criteria,
  });
  return data;
}

export interface CancelMobileChangeRequestBody {
  id: string;
  tenantId: string;
  comment?: string;
}

/**
 * POST .../mobile-change-request/_cancel -> { MobileChangeRequests: [...] }
 *
 * The requester cancels their own request, only while it is PENDING. Same
 * contract as micro-ui's `FacilityService.cancelMobileChangeRequest`.
 */
export async function cancelMobileChangeRequest(
  body: CancelMobileChangeRequestBody,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post(`${MOBILE_CHANGE_REQUEST_BASE}/_cancel`, {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });
  return data;
}
