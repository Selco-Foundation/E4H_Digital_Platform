import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { OrganisationSearchResponse, OrgUserSearchResponse } from "../types/field-plan";

/** The vendor organisations that can be given a plan's work. */
export async function searchOrganisations(
  tenantId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrganisationSearchResponse> {
  const { data } = await apiClient.post<OrganisationSearchResponse>(
    "/vendor/organisation/v1/_search",
    { RequestInfo: createRequestInfo(accessToken, user), SearchCriteria: { tenantId } },
    { params: { tenantId, limit: 1000, offset: 0 } },
  );
  return data;
}

/** The users of the given organisations. */
export async function searchOrganisationUsers(
  criteria: { tenantId: string; organizationIds: string[] },
  accessToken: string,
  user?: AuthUser | null,
): Promise<OrgUserSearchResponse> {
  const { data } = await apiClient.post<OrgUserSearchResponse>(
    "/vendor/organisation/v1/user/_search",
    { RequestInfo: createRequestInfo(accessToken, user), OrgUser: criteria },
    { params: { tenantId: criteria.tenantId, limit: 1000, offset: 0 } },
  );
  return data;
}
