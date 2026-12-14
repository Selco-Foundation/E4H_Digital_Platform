import type { AuthUser } from "../stores/auth-store";
import { apiClient } from "./client";
import { createRequestInfo } from "./request-info";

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
  /** Only requests in these statuses; omit for all. */
  status?: string[];
  /** Only this user's requests. Needed for a CRM, whose search otherwise returns everyone's in their area. */
  userUuid?: string;
  limit?: number;
  offset?: number;
}

/**
 * POST .../mobile-change-request/_search -> { MobileChangeRequests: [...], totalCount }
 *
 * A non-CRM caller always gets only their own requests, newest first; a CRM
 * (COMPLAINT_ASSESSOR) gets everyone's. Same contract as micro-ui's
 * `FacilityService.searchMobileChangeRequests`.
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

export interface MobileChangeDecisionBody {
  id: string;
  tenantId: string;
  comment?: string;
}

/**
 * POST .../mobile-change-request/_approve -> { MobileChangeRequests: [...] }
 *
 * A CRM approves a PENDING request; the backend updates the user's number.
 * Same contract as micro-ui's `FacilityService.approveMobileChangeRequest`.
 */
export async function approveMobileChangeRequest(
  body: MobileChangeDecisionBody,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post(`${MOBILE_CHANGE_REQUEST_BASE}/_approve`, {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });
  return data;
}

/**
 * POST .../mobile-change-request/_reject -> { MobileChangeRequests: [...] }
 *
 * A CRM rejects a PENDING request; the user's number stays as it is.
 * Same contract as micro-ui's `FacilityService.rejectMobileChangeRequest`.
 */
export async function rejectMobileChangeRequest(
  body: MobileChangeDecisionBody,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post(`${MOBILE_CHANGE_REQUEST_BASE}/_reject`, {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });
  return data;
}
