import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  FacilitySearchCriteria,
  FacilitySearchResponse,
  FacilityUpdate,
  NewFacility,
  VendorOrganisationResponse,
} from "../types/facility";
import { FACILITY_ADMIN } from "../utils/access";

/**
 * The role is sent because the search is scoped by it: someone who is a Facility Admin in one state and
 * a project manager in another gets the area for this screen. The API checks it against their own roles.
 */
export async function searchFacilities(
  criteria: FacilitySearchCriteria,
  accessToken: string,
  user?: AuthUser | null,
): Promise<FacilitySearchResponse> {
  const { data } = await apiClient.post<FacilitySearchResponse>(
    "/facility-service/v2/facility/_bulk-search",
    { RequestInfo: createRequestInfo(accessToken, user), Facility: criteria },
    { headers: { "x-acting-role": FACILITY_ADMIN } },
  );

  return data;
}

export async function createFacility(
  facility: NewFacility,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>("/facility-service/v2/facility/create", {
    RequestInfo: createRequestInfo(accessToken, user),
    facilities: [facility],
  });

  return data;
}

export async function updateFacility(
  facility: FacilityUpdate,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>("/facility-service/v2/facility/update", {
    RequestInfo: createRequestInfo(accessToken, user),
    FacilityUpdate: facility,
  });

  return data;
}

/** The vendor organisations mapped to a facility. */
export async function searchFacilityVendors(
  body: { tenantId: string; facilityId: string },
  accessToken: string,
  user?: AuthUser | null,
): Promise<VendorOrganisationResponse> {
  const { data } = await apiClient.post<VendorOrganisationResponse>(
    "/facility-service/v2/facility/vendor-organisations/_search",
    { RequestInfo: createRequestInfo(accessToken, user), ...body },
  );

  return data;
}

/** `organisationCodes` is the full list wanted; an empty one removes every vendor. */
export async function updateFacilityVendors(
  body: { tenantId: string; facilityId: string; organisationCodes: string[] },
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>("/facility-service/v2/facility/vendor-organisations/_update", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });

  return data;
}
