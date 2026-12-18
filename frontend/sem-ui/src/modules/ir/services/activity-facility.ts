import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type {
  ActivityFacilitySearchResponse,
  BulkWorkflowUpdateResponse,
  WorkflowDocument,
} from "../types/activity-facility";

/** The `ActivityFacility` criteria of `/activity/v1/activities/_search`. */
export interface ActivityFacilitySearchCriteria {
  tenantId: string;
  /** Only installations the user reviews, not ones they see through another role. */
  assignedRoles?: string[];
  ids?: string[];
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

/**
 * The body of `/activity/v1/activities/bulk/workflow/update`. With `isAllSelected` the server
 * approves every installation `filters.searchCriteria` matches, on every page; otherwise only
 * `activityFacilityIds`.
 */
export interface BulkWorkflowUpdateBody {
  workflow: { action: string; comments: string };
  isAllSelected: boolean;
  activityFacilityIds?: string[];
  filters?: {
    searchCriteria: {
      statuses: string[];
      fieldPlanIds?: string[];
      activityIds?: string[];
      searchText?: string;
      boundaryCodes?: string[];
    };
  };
}

/**
 * Returns the HTTP status with the body: a 207 (some installations failed) resolves like a 200,
 * and only the status tells them apart.
 */
export async function bulkUpdateActivityFacilitiesWorkflow(
  body: BulkWorkflowUpdateBody,
  accessToken: string,
  user?: AuthUser | null,
): Promise<{ status: number; data: BulkWorkflowUpdateResponse }> {
  const response = await apiClient.post<BulkWorkflowUpdateResponse>(
    "/activity/v1/activities/bulk/workflow/update",
    {
      RequestInfo: createRequestInfo(accessToken, user),
      ...body,
    },
  );

  return { status: response.status, data: response.data };
}

/** The body of `/activity/v1/activities/workflow/update`: one decision on one installation. */
export interface WorkflowUpdateBody {
  activityFacilityId: string;
  workflow: { action: string; comment: string; documents: WorkflowDocument[] };
  /** The rejection reasons, one comment each. */
  transactions: Array<{ comments: Array<{ commentMessage: string; assetType: string }> }>;
}

export async function updateActivityFacilityWorkflow(
  body: WorkflowUpdateBody,
  accessToken: string,
  user?: AuthUser | null,
): Promise<unknown> {
  const { data } = await apiClient.post<unknown>("/activity/v1/activities/workflow/update", {
    RequestInfo: createRequestInfo(accessToken, user),
    ...body,
  });

  return data;
}
