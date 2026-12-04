import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

export interface ComplainantFacilityResponse {
  facilities?: Array<{
    facility_id?: string;
    facility_name?: string;
    facility_status?: string | null;
    boundaryCode?: string;
  }>;
  totalCount?: number;
}

/**
 * The O&M-ready facilities the caller can raise tickets for. Acting as COMPLAINANT makes the
 * facility service return only the facilities they are POC for (micro-ui useFacility with
 * ["COMPLAINANT"]); no boundary is sent, the server derives the scope.
 */
export async function searchComplainantFacilities(
  tenantId: string,
  accessToken: string,
  user: AuthUser | null | undefined,
): Promise<ComplainantFacilityResponse> {
  const { data } = await apiClient.post<ComplainantFacilityResponse>(
    "/facility-service/v2/facility/_bulk-search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      Facility: { tenantId: [tenantId], isOnmReady: true, sendNonPaginatedResponse: true },
    },
    { headers: { "x-acting-role": "COMPLAINANT" } },
  );
  return data;
}
