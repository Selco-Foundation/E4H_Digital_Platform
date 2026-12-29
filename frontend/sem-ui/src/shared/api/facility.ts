import { createRequestInfo } from "./request-info";
import { apiClient } from "./client";
import type { AuthUser } from "../stores/auth-store";

/** `_bulk-search`'s `Facility` criteria. `state`/`district`/`block` cover everything beneath the codes. */
export interface FacilitySearchCriteria {
  tenantId: string[];
  isOnmReady?: boolean;
  state?: string[];
  district?: string[];
  block?: string[];
  /** Partial match on facility name, HFR ID, NIN ID or PoC username. */
  searchText?: string;
  sortBy?: "createdAt" | "updatedAt" | "facilityName";
  sortOrder?: "asc" | "desc";
  limit: number;
  offset: number;
}

export interface FacilitySearchResponse {
  facilities?: Array<{
    boundaryCode?: string;
    facility_id?: string;
    facility_name?: string;
  }>;
  totalCount?: number;
}

export async function searchFacilities(
  criteria: FacilitySearchCriteria,
  actingRoles: string[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<FacilitySearchResponse> {
  const { data } = await apiClient.post<FacilitySearchResponse>(
    "/facility-service/v2/facility/_bulk-search",
    { RequestInfo: createRequestInfo(accessToken, user), Facility: criteria },
    // The facility service scopes the answer to the caller's jurisdictions for these roles.
    actingRoles.length ? { headers: { "x-acting-role": actingRoles.join(",") } } : undefined,
  );
  return data;
}
