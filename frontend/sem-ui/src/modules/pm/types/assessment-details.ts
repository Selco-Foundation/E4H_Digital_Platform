import type { AssessmentPlan } from "./assessment-plan";

/** How far a plan's assessments have got, as `/field-planner/assessment/v1/plan/_detail` counts them. */
export interface AssessmentPlanMetrics {
  remoteAssessmentDone?: number | null;
  remoteAssessmentTotal?: number | null;
  onSiteAssessmentDone?: number | null;
  onSiteAssessmentAssigned?: number | null;
  eligible?: number | null;
  notEligible?: number | null;
  resultPending?: number | null;
}

/** A plan with its counts, assessors and whether a field plan can follow it. */
export interface AssessmentPlanDetail extends AssessmentPlan {
  metrics?: AssessmentPlanMetrics | null;
  canProceedToFieldPlan?: boolean | null;
}

/** `/field-planner/assessment/v1/plan/_detail` and `_mark-complete` answer with the plan. */
export interface AssessmentPlanDetailResponse {
  plan?: AssessmentPlanDetail;
}

/** One facility of an assessment plan, as `/field-planner/assessment/v1/plan/facility/_search` returns it. */
export interface PlanFacility {
  planFacilityId: string;
  assessmentPlanId?: string;
  facilityId?: string;
  facilityName?: string | null;
  facilityCategory?: string | null;
  facilityType?: string | null;
  /** Display names, not boundary codes. */
  district?: string | null;
  block?: string | null;
  /** The remote (phone) assessment. */
  phoneStatus?: string | null;
  /** The on-site (field) assessment. */
  fieldStatus?: string | null;
  /** The result: ELIGIBLE, NOT_ELIGIBLE or PENDING. */
  overallStatus?: string | null;
  remarks?: string | null;
  [key: string]: unknown;
}

/** The facility search's `filters`: codes, every list optional. */
export interface AssessmentFacilityFilterQuery {
  districts?: string[];
  blocks?: string[];
  facilityCategories?: string[];
  facilityTypes?: string[];
  phoneStatuses?: string[];
  fieldStatuses?: string[];
  overallStatuses?: string[];
}

export interface PlanFacilitySearchRequest {
  planId: string;
  filters: AssessmentFacilityFilterQuery;
  /** A facility's name. */
  searchText?: string;
}

export interface PlanFacilitySearchResponse {
  facilities?: PlanFacility[];
  pagination?: { offset?: number; limit?: number; total?: number | null } | null;
}

/** One facility's decision: send it for an on-site assessment, or set its result. */
export interface FacilityDecision {
  planFacilityId: string;
  assignForField?: boolean;
  overallStatus?: string;
  /** Why the result goes against both assessments. */
  remarks?: string;
}

/** A bulk decision applies what it can: `errors` lists the facilities it didn't change. */
export interface FacilityDecisionBulkResponse {
  success?: PlanFacility[] | null;
  errors?: Array<{ planFacilityId?: string; code?: string; message?: string }> | null;
}

/** A facility row as the page shows it; a status not started yet is NOT_INITIATED. */
export interface AssessmentFacility {
  id: string;
  name: string;
  facilityType: string;
  district: string;
  block: string;
  remoteStatus: string;
  onSiteStatus: string;
  /** Empty while no result is set. */
  result: string;
}

export interface AssessmentFacilityPage {
  facilities: AssessmentFacility[];
  totalCount: number;
}

/** The summary card's counts. */
export interface AssessmentSummary {
  totalFacilities: number;
  remoteAssessmentDone: number;
  remoteAssessmentTotal: number;
  onSiteAssessmentDone: number;
  onSiteAssessmentAssigned: number;
  eligible: number;
  notEligible: number;
}

/** A facility category or type from the `facility` MDMS module. */
export interface FacilityMasterOption {
  code: string;
  name?: string;
  /** A type's category code. */
  facilityCategory?: string;
}

/** The filter popover's picks, as the URL keeps them. */
export interface AssessmentFilters {
  category: string[];
  facilityType: string[];
  district: string[];
  block: string[];
  remoteStatus: string[];
  onSiteStatus: string[];
  result: string[];
}

export type AssessmentFilterKey = keyof AssessmentFilters;

/** What the Mark Eligible / Not Eligible buttons have to ask or say before deciding. */
export type MarkResultScenario =
  | "BLOCK_REMOTE_PENDING"
  | "REASON_REQUIRED"
  | "BULK_NOT_SUPPORTED"
  | "WARN_ONSITE_PENDING"
  | "WARN_ONSITE_NOT_INITIATED"
  | "PROCEED";

export type AssessmentResult = "ELIGIBLE" | "NOT_ELIGIBLE";
