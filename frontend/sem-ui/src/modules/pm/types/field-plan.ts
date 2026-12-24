import type { IngestedFile } from "./project";

/** A field plan's area as the field planner stores it: boundary codes, not objects. */
export interface FieldPlanGeography {
  state?: string;
  districts?: string[];
  blocks?: string[];
}

export interface FieldPlanActivity {
  code: string;
  name?: string;
}

/** A field plan as `/field-planner/v1/field-plans/_search` returns it. Updates send it back whole. */
export interface FieldPlan {
  id: string;
  tenantId?: string;
  projectId?: string;
  name?: string;
  /** DRAFT until the wizard is submitted, then SCHEDULED. */
  status?: string | null;
  startDate?: number;
  endDate?: number;
  geographyDetails?: FieldPlanGeography | null;
  activities?: FieldPlanActivity[] | null;
  [key: string]: unknown;
}

export interface FieldPlanRecordResponse {
  FieldPlans?: FieldPlan[];
}

/** The body of `/field-planner/v1/field-plans/_create` and `_update` besides RequestInfo. */
export interface FieldPlanUpsertRequest {
  FieldPlans: Array<Omit<FieldPlan, "id"> & { id?: string }>;
  apiOperation: "CREATE" | "UPDATE";
  /** On update: let the project's dates stretch to cover the plan's. */
  isCascadingProjectDateUpdate?: boolean;
}

export interface FieldPlanUpsertResponse {
  FieldPlans?: FieldPlan[];
}

/** Step 1 of the field plan wizard, as the form holds it. Dates are `yyyy-MM-dd`. */
export interface FieldPlanDetailsForm {
  districtCodes: string[];
  blockCodes: string[];
  startDate: string;
  endDate: string;
  activityCodes: string[];
}

/** One option of MDMS `common-masters.Activities`, with the roles its work needs. */
export interface ActivityMaster {
  code: string;
  name: string;
  roles: Array<{ code: string; name: string }>;
}

/** One distinct system of the plan's uploaded facilities. */
export interface SystemTypeCapacity {
  systemType?: string | null;
  totalSystemCapacity?: string | null;
  rectificationSite?: boolean | null;
}

/** `/field-planner/v1/field-plans/facility/system_type_capacity/_search`. */
export interface SystemTypeCapacityResponse {
  systemTypeCapacities?: SystemTypeCapacity[];
}

/** An ICC template already filled in for this plan. The backend keeps no file name for it. */
export interface FieldPlanTemplate {
  id: string;
  fieldPlanId?: string;
  systemType?: string | null;
  totalCapacity?: string | null;
  fileStoreId?: string | null;
  rectificationSite?: boolean | null;
}

/** `/field-planner/v1/field-plan-templates/_search`. */
export interface FieldPlanTemplateResponse {
  FieldPlanTemplates?: FieldPlanTemplate[];
  TotalCount?: number;
}

/** A blank ICC template for one system type, to download and fill in. */
export interface IccTemplate {
  id?: string;
  fileStoreId?: string | null;
  systemType?: string | null;
  totalSystemCapacity?: string | null;
}

/** `/field-planner/v1/field-plans/icc-report/_search`. */
export interface IccTemplateResponse {
  iccTemplates?: IccTemplate[];
}

/** One item of an ICC report upload, paired by position with the uploaded files. */
export interface IccReportItem {
  /** The saved template's id when replacing it, "" for a new one. */
  id: string;
  systemType: string;
  totalSystemCapacity: string;
  rectificationSite: boolean;
  fieldPlanId: string;
  tenantId: string;
}

/** One row of the ICC step: a system the plan installs, and its filled-in template. */
export interface IccRow {
  key: string;
  systemTypeCode: string;
  systemTypeName: string;
  /** The capacity as the facility data gave it, e.g. "3" or "3 kWp". */
  capacity: string;
  isRectification: boolean;
  /** The template saved for this row, which an upload then replaces. */
  template?: FieldPlanTemplate;
}

/** What the wizard knows about a row's file in this visit, on top of what is saved. */
export interface IccRowUpload {
  /** The file just uploaded, or null once removed. */
  fileName: string | null;
  /** The file sent back with the failing values marked. */
  errorFile?: IngestedFile;
}

/** A vendor organisation, from `/vendor/organisation/v1/_search`. */
export interface Organisation {
  id: string;
  name?: string;
  [key: string]: unknown;
}

export interface OrganisationSearchResponse {
  organisations?: Organisation[];
  TotalCount?: number;
}

/** A user of a vendor organisation, from `/vendor/organisation/v1/user/_search`. */
export interface OrgUser {
  userId?: string;
  organizationId?: string;
  user?: {
    uuid?: string;
    name?: string;
    emailId?: string;
    roles?: Array<{ code?: string; name?: string }>;
    [key: string]: unknown;
  } | null;
}

export interface OrgUserSearchResponse {
  OrgUsers?: OrgUser[];
  TotalCount?: number;
}

/** A user who can be given an activity: an organisation's user with the roles they hold. */
export interface AssignableUser {
  uuid: string;
  name: string;
  emailId: string;
  organizationId: string;
  roleCodes: string[];
}

/** Who does a plan's activity, as `/activity/v1/activities/assignment/_search` returns it. */
export interface ActivityAssignment {
  id?: string;
  tenantId?: string;
  assignedTo?: string;
  assignedBy?: string;
  fieldPlanId?: string;
  pocNumber?: string;
  role?: { code?: string; name?: string } | null;
  activityId?: string;
  activityCode?: string;
  startDate?: number;
  endDate?: number;
  isEmailSent?: boolean | null;
  auditDetails?: { createdTime?: number; [key: string]: unknown } | null;
  [key: string]: unknown;
}

export interface ActivityAssignmentSearchResponse {
  ActivityAssignment?: ActivityAssignment[];
  TotalCount?: number;
}

/** One row of the activity details table, as the form holds it. Dates are `yyyy-MM-dd`. */
export interface AssignmentRow {
  key: string;
  activityCode: string;
  /** The stored assignment this row edits; missing for a new row. */
  saved?: ActivityAssignment;
  startDate: string;
  endDate: string;
  poNumber: string;
  organizationId: string;
  roleCode: string;
  userUuid: string;
  /** The user was told by email; such a row can no longer be removed. */
  isEmailSent: boolean;
  /** A stored row taken out of the table: it is unassigned on save. */
  removed?: boolean;
}

export type AssignmentField = "startDate" | "endDate" | "poNumber" | "organizationId" | "roleCode" | "userUuid";

/** A row's missing fields, by row key. */
export type AssignmentErrors = Record<string, Partial<Record<AssignmentField, true>>>;
