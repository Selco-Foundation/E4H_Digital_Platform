/** A place stored as its code, or as an object holding the code. */
type StoredBoundary = string | { code?: string | null } | null;

/** One step of a visit's workflow, as `/asset-amc/v1/visit/_search` returns it. */
export interface AmcVisitProcessInstance {
  id?: string;
  action?: string | null;
  state?: { state?: string | null } | null;
  /** The reasons given, as JSON text of `[{reason, comment}]`. */
  comment?: string | null;
  documents?: Array<{ documentType?: string | null; fileStoreId?: string | null }> | null;
  auditDetails?: { lastModifiedTime?: number | null } | null;
}

/** One scheduled AMC visit, as `/asset-amc/v1/visit/_search` returns it: the fields the PM pages read. */
export interface ScheduledVisit {
  id: string;
  status?: string | null;
  visitNumber?: number | null;
  amcConfiguration?: { durationMonths?: number | null; visitFrequencyMonths?: number | null } | null;
  facility?: {
    id?: string | null;
    facility_name?: string | null;
    facility_type?: string | null;
    additionalDetails?: {
      boundary?: { state?: StoredBoundary; district?: StoredBoundary; block?: StoredBoundary } | null;
    } | null;
  } | null;
  assignments?: Array<{ user?: { name?: string | null } | null }> | null;
  processInstances?: AmcVisitProcessInstance[] | null;
  /** What the field staff filled in at the visit, and its photos. */
  visitReport?: {
    responses?: Record<string, unknown> | null;
    documents?: Array<{ fileStoreId?: string | null }> | null;
  } | null;
}

export interface ScheduledVisitSearchResponse {
  ScheduledVisits?: ScheduledVisit[];
  TotalCount?: number;
}

/** `/asset-amc/v1/visit/_search`'s criteria, as the visits pages send them. */
export interface AmcVisitSearchCriteria {
  tenantId: string;
  ids?: string[];
  amcConfigurationIds?: string[];
  statuses?: string[];
  /** Partial, case-insensitive match. */
  searchText?: string;
}

/** A facility's AMC numbers so far, as `/asset-amc/v1/visit/amc-summary/_search` returns them. */
export interface AmcFacilitySummary {
  facilityId?: string;
  amcNumber?: string | null;
  completedAmcNumbers?: number[] | null;
  lapsedAmcNumbers?: number[] | null;
}

export interface AmcFacilitySummaryResponse {
  FacilitiesAmcSummary?: AmcFacilitySummary[];
}

/** One row of a facility's AMC visits, as installation-ui shows it. */
export interface AmcVisitListItem {
  id: string;
  facilityName: string;
  /** Boundary codes; empty when the facility has none. */
  district: string;
  block: string;
  assignedTo: string;
  /** The status code; empty when it has none. */
  status: string;
}

export interface AmcVisitListResult {
  visits: AmcVisitListItem[];
  totalCount: number;
}

/** The facts at the top of a visit's page, as installation-ui's info card. */
export interface AmcVisitDetail {
  id: string;
  facilityName: string;
  facilityType: string;
  /** Boundary codes; empty when the facility has none. */
  state: string;
  district: string;
  block: string;
  status: string;
  /** "2/5": this visit of the AMC's visits, or the summary's number, or "-". */
  amcNumber: string;
  /** "1, 2", or "-". */
  completedAmcNumbers: string;
  lapsedAmcNumbers: string;
}

/** One step of a visit's history, newest first. */
export interface AmcVisitAuditEntry {
  id: string;
  status: string;
  /** dd/mm/yyyy. */
  date: string;
  reasons: Array<{ reason: string; comment?: string }>;
}

/** Everything a visit's page shows, read from the visit and the facility's AMC summary. */
export interface AmcVisitView {
  detail: AmcVisitDetail;
  auditTrail: AmcVisitAuditEntry[];
  /** The visit report's answers, keyed by field; null when no report was submitted. */
  responses: Record<string, unknown> | null;
  imageFileStoreIds: string[];
  /** The installation form the visit's report was submitted with, if any. */
  reportFileStoreId?: string;
}

/** The visit report form from MDMS `AMC.FormConfig`: its fields, and sections nested under it. */
export interface AmcFormConfig {
  sectionName?: string;
  properties?: Array<{ field: string; label: string }> | null;
  children?: AmcFormConfig[] | null;
}

/** One titled group of the visit report's answers. */
export interface AmcVisitReportSection {
  /** The MDMS section name, a localization key; absent for the form's own top-level fields. */
  titleKey?: string;
  items: Array<{ label: string; value: string }>;
}
