import type { VerificationDocument } from "./create-incident";

export interface IncidentAuditDetails {
  createdTime?: number;
  lastModifiedTime?: number;
}

/** An assessed issue as the user picks it: type = ServiceDefs menuPath, subType = its serviceCode. */
export interface AssessedIssue {
  type: string;
  subType: string;
}

/** An assessed issue as im-services stores it: the action that set it, by whom (user uuid) and when (epoch ms). */
export interface AssessedIssueRecord extends Partial<AssessedIssue> {
  action?: string;
  by?: string;
  at?: number;
  /** In assessedIssueHistory: the value it replaced. */
  previous?: Partial<AssessedIssue>;
}

export interface IncidentAdditionalDetail {
  outOfScopeReason?: unknown[];
  declineReason?: unknown[];
  fileStoreId?: VerificationDocument[];
  /** E4H: one entry per time the action was taken, oldest first. */
  reopenreason?: unknown[];
  rejectReason?: unknown[];
  sendBackReason?: unknown[];
  oowResponses?: unknown[];
  spcResponses?: unknown[];
  onHoldReason?: unknown[];
  /** The current assessed issue, owned by im-services. */
  assessedIssue?: AssessedIssueRecord;
  /** Every change to the assessed issue, oldest first. */
  assessedIssueHistory?: AssessedIssueRecord[];
  /** The latest Resolved By code (MDMS Incident.ResolvedBy), owned by im-services. */
  resolvedBy?: string;
  /** One entry per Resolve that sent its own fields, oldest first, owned by im-services. */
  resolveResponses?: Array<{ action?: string; by?: string; at?: number; resolvedBy?: string }>;
}

export interface Incident {
  tenantId: string;
  incidentId: string;
  applicationStatus: string;
  incidentType: string;
  incidentSubType: string;
  /** Who raised it: HCR (facility user), CRM or RMS (auto-generated). */
  reporterType?: string;
  systemFunctional?: string;
  district?: string;
  block?: string;
  boundaryCode?: string;
  /** The end user site and the (top-level) asset the ticket was raised on. */
  facilityId?: string;
  assetId?: string;
  comments?: string;
  phcSubType?: string;
  filedDate?: number;
  auditDetails?: IncidentAuditDetails;
  additionalDetail?: IncidentAdditionalDetail;
  reporter?: { uuid?: string; tenantId?: string; name?: string; mobileNumber?: string };
  entryChannel?: string;
  createdOnBehalf?: boolean;
}

export interface IncidentWorkflow {
  action?: string;
  comments?: string;
  rating?: number;
  assignes?: string[] | null;
  verificationDocuments?: VerificationDocument[];
  outOfScopeReason?: unknown;
  declineReason?: unknown;
  reopenreason?: string;
  /** The action's own answers (assessed issue, resolvedBy, …), which im-services validates and stores. */
  additionalDetail?: Record<string, unknown>;
}

export interface IncidentWrapper {
  incident: Incident;
  workflow: IncidentWorkflow;
}

export interface IncidentSearchResponse {
  IncidentWrappers?: IncidentWrapper[];
  Errors?: Array<{ message?: string }>;
}

export interface ComplaintDetailsRow {
  labelKey: string;
  value: string;
}

export interface ComplaintDetailsData {
  incidentId: string;
  tenantId: string;
  rows: ComplaintDetailsRow[];
  incident: Incident;
  workflow: IncidentWorkflow;
  images: string[];
  videos: Array<{ master?: string | null; original?: string | null }>;
  thumbnails: string[];
}

export interface WorkflowAssignee {
  name?: string;
  mobileNumber?: string;
  userName?: string;
  uuid?: string;
}

export interface WorkflowProcessInstance {
  action?: string;
  comment?: string;
  rating?: number;
  tenantId?: string;
  businessService?: string;
  assigner?: WorkflowAssignee;
  assignes?: WorkflowAssignee[];
  documents?: VerificationDocument[];
  thumbnailsToShow?: {
    thumbs?: string[];
    images?: string[];
    videos?: Array<{ master?: string | null; original?: string | null }>;
  };
  wfComments?: Array<{ comment?: string }>;
  auditDetails?: {
    createdTime?: number;
    lastModifiedTime?: number;
  };
  state?: {
    state?: string;
    applicationStatus?: string;
    uuid?: string;
    isTerminateState?: boolean;
  };
  nextActions?: Array<{ action?: string; roles?: string }>;
}

export interface WorkflowActionState {
  nextActions?: Array<{
    action?: string;
    roles?: string[];
    assigneeRoles?: string[];
  }>;
}

export interface WorkflowTimelineCheckpoint {
  performedAction?: string;
  status?: string;
  state?: string;
  assigner?: WorkflowAssignee;
  rating?: number;
  wfComment?: string[];
  thumbnailsToShow?: {
    thumbs?: string[];
    fullImage?: string[];
    videos?: Array<{ master?: string | null; original?: string | null }>;
  };
  assignes?: WorkflowAssignee[];
  auditDetails?: {
    created?: string;
    lastModified?: string;
    lastModifiedEpoch?: number;
  };
}

export interface WorkflowDetailsData {
  timeline: WorkflowTimelineCheckpoint[];
  nextActions: Array<{ action: string; roles?: string }>;
  actionState?: WorkflowActionState;
  processInstances: WorkflowProcessInstance[];
  applicationBusinessService?: string;
}

export interface WorkflowProcessSearchResponse {
  ProcessInstances?: WorkflowProcessInstance[];
}

export interface UpdateIncidentResponse {
  IncidentWrappers?: IncidentWrapper[];
  Errors?: Array<{ message?: string }>;
  message?: string;
}
