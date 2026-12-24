/** Who assesses a plan: one user per role, as `/field-planner/assessment/v1/plan` takes and returns them. */
export interface AssessorAssignment {
  role: string;
  /** The user's uuid. */
  userId: string;
  /** Filled in by the backend from the user's record. */
  email?: string | null;
  pocNumber?: string | null;
}

/** The plan's area: the project's state code and the district and block codes picked in it. */
export interface AssessmentPlanGeography {
  state?: string;
  districts?: string[];
  blocks?: string[];
}

/** An assessment plan as the backend stores it; an update sends it back whole. */
export interface AssessmentPlan {
  id: string;
  tenantId?: string;
  projectId?: string;
  name?: string;
  startDate?: number;
  endDate?: number;
  /** DRAFT until submitted, then ACTIVE, and CLOSED once marked complete. */
  status?: string | null;
  healthFacilityCount?: number | null;
  geographyDetails?: AssessmentPlanGeography | null;
  assessors?: AssessorAssignment[] | null;
  [key: string]: unknown;
}

/** `/field-planner/assessment/v1/plan/_create` and `_update` answer with the saved plan. */
export interface AssessmentPlanUpsertResponse {
  plan?: AssessmentPlan;
}

/** The body of a create or update besides RequestInfo; a new plan has no id yet. */
export interface AssessmentPlanUpsertRequest {
  plan: Omit<AssessmentPlan, "id"> & { id?: string };
  /** Sent only with an update; replaces every assessor of the plan. */
  assessors?: AssessorAssignment[];
}

/** The details step of the wizard, as its fields hold it. */
export interface AssessmentDetailsForm {
  name: string;
  districtCodes: string[];
  blockCodes: string[];
  /** `yyyy-MM-dd`. */
  startDate: string;
  endDate: string;
}
