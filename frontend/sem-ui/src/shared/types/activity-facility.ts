/** One row of a plan's worklist: one installation at one facility. */
export interface ReviewFacility {
  /** The activity facility's id: the installation's id in the URL and in workflow calls. */
  id: string;
  facilityId?: string;
  facilityName: string;
  status: string;
  block?: string;
  district?: string;
  /** The field staff's vendor. */
  assignedTo?: string;
  /** The activity's type as the backend names it, e.g. "Installation". Free text, shown as it is. */
  activityType?: string;
  isRectificationSite: boolean;
  /** Whether the signed-in user is the reviewer this installation is assigned to; decided by the backend. */
  canAct: boolean;
}

export interface ReviewFacilitySearchResult {
  facilities: ReviewFacility[];
  totalCount: number;
}

// Raw `/activity/v1/activities/_search` shapes: only the fields the screens read.
export interface ActivityFacilityBoundary {
  district?: string;
  block?: string;
}

export interface ActivityFacilityRecord {
  id: string;
  facilityId?: string;
  fieldPlanId?: string;
  status?: string;
  staffVendorName?: string;
  activityType?: string;
  canAct?: boolean;
  /** Epoch millis the activity started; 0 or absent while it hasn't. */
  activatedAt?: number | null;
  /** Epoch millis the activity finished; 0 or absent while it hasn't. */
  completedAt?: number | null;
  additionalDetails?: Record<string, unknown> | null;
  facility?: {
    facility_name?: string;
    facility_type?: string;
    boundary?: ActivityFacilityBoundary;
  };
  fieldPlan?: {
    id?: string;
    name?: string;
    /** Epoch millis the plan is due to end. */
    endDate?: number | null;
    project?: { id?: string; name?: string };
  };
}

/** A document the field team attached to a workflow step. */
export interface WorkflowDocument {
  documentType?: string;
  fileStoreId?: string;
  [key: string]: unknown;
}

export interface ActivityWorkflowStep {
  id?: string;
  action?: string;
  documents?: WorkflowDocument[];
  state?: { state?: string };
  auditDetails?: { lastModifiedTime?: number };
}

export interface ActivityTransaction {
  /** The workflow step it belongs to. */
  processInstanceId?: string;
  comments?: Array<{ assetType?: string; commentMessage?: string }>;
}

export interface ActivityFacilityRow {
  activityFacility: ActivityFacilityRecord;
  /** Newest first. */
  workflow?: ActivityWorkflowStep[];
  transactions?: ActivityTransaction[];
}

export interface ActivityFacilitySearchResponse {
  facility?: ActivityFacilityRow[];
  TotalCount?: number;
}
