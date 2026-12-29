import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { FaJurisdiction, VendorOrganisationResponse } from "../types/facility";

interface JurisdictionResponse {
  Employees?: Array<{ jurisdictions?: FaJurisdiction[] }>;
}

/** The user's own HRMS record. Version 2, since only that says which roles each jurisdiction applies to. */
export async function searchOwnEmployee(
  userName: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<JurisdictionResponse> {
  const { data } = await apiClient.post<JurisdictionResponse>(
    "/egov-hrms/v2/employees/_search",
    { RequestInfo: createRequestInfo(accessToken, user) },
    { params: { tenantId: tenantId(), codes: userName, isActive: true } },
  );

  return data;
}

export async function searchActiveVendors(
  page: { limit: number; offset: number },
  accessToken: string,
  user?: AuthUser | null,
): Promise<VendorOrganisationResponse> {
  const { data } = await apiClient.post<VendorOrganisationResponse>(
    "/vendor/organisation/v1/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      SearchCriteria: { tenantId: tenantId(), orgType: "VENDOR", orgStatus: "ACTIVE" },
      // This endpoint reads paging from the body and ignores limit/offset query params.
      Pagination: page,
    },
    { params: { tenantId: tenantId() } },
  );

  return data;
}
