import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { ActivityAssignmentSearchResponse } from "../types/installation-plan";

/** The `ActivityAssignment` criteria of `/activity/v1/activities/assignment/_search`. */
export interface ActivityAssignmentSearchCriteria {
  tenantId: string;
  roles?: string[];
  /** The assignee's user uuid. */
  assignedTo?: string;
  /** Partial, case-insensitive match on the plan name. */
  searchText?: string;
  ids?: string[];
}

export async function searchActivityAssignments(
  criteria: ActivityAssignmentSearchCriteria,
  options: { limit?: number; offset?: number },
  accessToken: string,
  user?: AuthUser | null,
): Promise<ActivityAssignmentSearchResponse> {
  const { data } = await apiClient.post<ActivityAssignmentSearchResponse>(
    "/activity/v1/activities/assignment/_search",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      ActivityAssignment: criteria,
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
