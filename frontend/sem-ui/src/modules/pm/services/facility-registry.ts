import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { RegistryFacilitySearchCriteria, RegistryFacilitySearchResponse } from "../types/facility-registry";
import { PM_ACTING_ROLE } from "../utils/access";

/**
 * Registered health facilities, a page at a time. The server scopes them to the caller's area for
 * the role named in `x-acting-role`; the header can't grant anything, as the server checks it
 * against the roles on the caller's own token.
 */
export async function searchRegistryFacilities(
  criteria: RegistryFacilitySearchCriteria,
  accessToken: string,
  user?: AuthUser | null,
): Promise<RegistryFacilitySearchResponse> {
  const { data } = await apiClient.post<RegistryFacilitySearchResponse>(
    "/facility-service/v2/facility/_bulk-search",
    { RequestInfo: createRequestInfo(accessToken, user), Facility: criteria },
    { headers: { "x-acting-role": PM_ACTING_ROLE } },
  );
  return data;
}
