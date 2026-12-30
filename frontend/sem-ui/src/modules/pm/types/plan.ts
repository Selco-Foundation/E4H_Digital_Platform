/** `/field-planner/v1/field-plans/_search`: a project's installation (field) plans. */
export interface FieldPlanSearchResponse {
  FieldPlans?: Array<{
    id: string;
    name?: string;
    status?: string | null;
    startDate?: number;
    endDate?: number;
    activities?: Array<{ code?: string; name?: string }> | null;
    /** The plan's area: one state code and the district and block codes picked in it. */
    geographyDetails?: { state?: string; districts?: string[]; blocks?: string[] } | null;
  }>;
  TotalCount?: number;
}

/** `/field-planner/assessment/v1/plan/_search`: a project's assessment plans. */
export interface AssessmentPlanSearchResponse {
  plans?: Array<{
    id: string;
    name?: string;
    status?: string | null;
    startDate?: number;
    endDate?: number;
    healthFacilityCount?: number | null;
  }>;
  pagination?: { offset?: number; limit?: number; total?: number };
}

/** `/asset-amc/v1/amc-plan/_search`: a project's AMC plans. */
export interface AmcPlanSearchResponse {
  AmcPlans?: Array<{
    id: string;
    name?: string;
    status?: string | null;
    startDate?: number;
    endDate?: number;
  }>;
  TotalCount?: number;
}

export type PlanKind = "assessment" | "field" | "amc";

/** One row of a project page's plan table, whichever kind of plan it is. */
export interface PlanListItem {
  id: string;
  name: string;
  /** Activity chips: the backend's name, or a key to translate (with that name as fallback). */
  activities: Array<{ name: string; labelKey?: string }>;
  startDate: string;
  endDate: string;
  /** Upper-case status; the screen translates it per plan kind. "" when the plan has none. */
  status: string;
  /** Assessment plans only. */
  healthFacilitiesCount?: number;
}

/** One field plan as its facilities page needs it. */
export interface FieldPlanDetail {
  id: string;
  name: string;
  /** The plan's activities: its facilities are searched for these. */
  activityCodes: string[];
  stateCode?: string;
  districtCodes: string[];
  blockCodes: string[];
}

export interface PlanListResult {
  plans: PlanListItem[];
  totalCount: number;
}
