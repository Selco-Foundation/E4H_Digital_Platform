import { apiClient } from "./client";
import { createRequestInfo } from "./request-info";
import type { AuthUser } from "../stores/auth-store";
import type { ActivityFacilitySearchResponse } from "../types/activity-facility";

/** The `ActivityFacility` criteria of `/activity/v1/activities/_search`. */
export interface ActivityFacilitySearchCriteria {
  tenantId: string;
  /** Only installations the user acts on through these roles, not ones they see through another role. */
  assignedRoles?: string[];
  ids?: string[];
  /** Registry facility ids: every activity carried out at those facilities. */
  facilityIds?: string[];
  fieldPlanIds?: string[];
  activityCodes?: string[];
  /** Block codes. */
  boundaryCodes?: string[];
  statuses?: string[];
  /** Partial, case-insensitive match on the facility name. */
  searchText?: string;
}

export async function searchActivityFacilities(
  criteria: ActivityFacilitySearchCriteria,
  options: { limit?: number; offset?: number },
  accessToken: string,
  user?: AuthUser | null,
): Promise<ActivityFacilitySearchResponse> {
  const { data } = await apiClient.post<ActivityFacilitySearchResponse>(
    "/activity/v1/activities/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      ActivityFacility: criteria,
    },
    {
      params: {
        tenantId: criteria.tenantId,
        offset: options.offset ?? 0,
        limit: options.limit ?? 10,
      },
    },
  );

  return data;
}
