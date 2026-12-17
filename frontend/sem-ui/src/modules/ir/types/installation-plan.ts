/** One row of the Installation Plans list: an installation plan assigned to the signed-in reviewer. */
export interface InstallationPlan {
  /** The activity assignment's id: the plan's id in the URL and in later searches. */
  id: string;
  name: string;
  fieldPlanId?: string;
  activityType?: string;
  activityId?: string;
  activityCode?: string;
  facilitiesCount: number;
  startDate: string;
  endDate: string;
  /** Approved reports over facilities, as a whole percentage. */
  completionRate: number;
  /** Reports waiting for the QC team (SUBMITTED_BY_SUPERVISOR). */
  pendingReviewCount: number;
  /** Facilities per workflow status. */
  statusCounts: Record<string, number>;
  stateBoundaryCode?: string;
}

export interface InstallationPlanSearchResult {
  plans: InstallationPlan[];
  totalCount: number;
}

// Raw `/activity/v1/activities/assignment/_search` shapes. "statusAgregation" is the API's own spelling.
export interface ActivityAssignmentStatusAggregation {
  status: string;
  occurrences: number;
}

export interface ActivityAssignmentFieldPlan {
  id?: string;
  name?: string;
  geographyDetails?: {
    state?: string;
  };
}

export interface ActivityAssignment {
  id: string;
  tenantId?: string;
  fieldPlanId?: string;
  fieldPlan?: ActivityAssignmentFieldPlan;
  activityName?: string;
  activityId?: string;
  activityCode?: string;
  startDate?: number;
  endDate?: number;
  status?: string;
  additionalDetails?: {
    countFieldPlanFacilities?: number;
    statusAgregation?: ActivityAssignmentStatusAggregation[];
  };
}

export interface ActivityAssignmentSearchResponse {
  ActivityAssignment?: ActivityAssignment[];
  TotalCount?: number;
}
