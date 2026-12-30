import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { ActivityAssignment, ActivityAssignmentSearchResponse } from "../types/field-plan";

/** Who is assigned to the plans' activities. */
export async function searchActivityAssignments(
  criteria: { tenantId: string; fieldPlanIds: string[] },
  accessToken: string,
  user?: AuthUser | null,
): Promise<ActivityAssignmentSearchResponse> {
  const { data } = await apiClient.post<ActivityAssignmentSearchResponse>(
    "/activity/v1/activities/assignment/_search",
    { RequestInfo: createRequestInfo(accessToken, user), ActivityAssignment: criteria },
    { params: { tenantId: criteria.tenantId, limit: 1000, offset: 0 } },
  );
  return data;
}

async function postAssignments(
  url: string,
  assignments: ActivityAssignment[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<ActivityAssignmentSearchResponse> {
  const { data } = await apiClient.post<ActivityAssignmentSearchResponse>(url, {
    RequestInfo: createRequestInfo(accessToken, user),
    ActivityAssignment: assignments,
  });
  return data;
}

export function createActivityAssignments(
  assignments: ActivityAssignment[],
  accessToken: string,
  user?: AuthUser | null,
) {
  return postAssignments("/activity/v1/activities/_assign-activity", assignments, accessToken, user);
}

export function updateActivityAssignments(
  assignments: ActivityAssignment[],
  accessToken: string,
  user?: AuthUser | null,
) {
  return postAssignments("/activity/v1/activities/assignment/_update", assignments, accessToken, user);
}

export function deleteActivityAssignments(
  assignments: ActivityAssignment[],
  accessToken: string,
  user?: AuthUser | null,
) {
  return postAssignments("/activity/v1/activities/_unassign-activity", assignments, accessToken, user);
}
