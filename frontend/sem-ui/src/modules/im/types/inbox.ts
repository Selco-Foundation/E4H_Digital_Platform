export interface ImInboxFilters {
  pgrQuery?: Record<string, string>;
  wfQuery?: Record<string, string>;
  wfFilters?: {
    /** "Assigned to me" tab. Unset means the role's default (see defaultsToAssignedToMe). */
    assignedToMe?: boolean;
    assignee?: Array<{ code: string }>;
    wfStatus?: Array<{ code: string }>;
  };
  pgrfilters?: {
    assetType?: Array<{ code: string; name?: string; key?: string }>;
    facility?: Array<{ code: string; name?: string }>;
    state?: Array<{ code: string; name?: string }>;
    district?: Array<{ code: string; name?: string }>;
    block?: Array<{ code: string; name?: string }>;
    applicationStatus?: Array<{ code: string }>;
  };
}

export interface ImInboxSearchParams {
  filters?: ImInboxFilters;
  limit?: number;
  offset?: number;
  nearingSLA?: boolean;
  /** Ticket number typed into the inbox search. */
  applicationNumber?: string;
}

export interface InboxIncidentReporter {
  name?: string;
  uuid?: string;
  userName?: string;
}

export interface InboxIncident {
  incidentId: string;
  incidentType: string;
  incidentSubType?: string;
  facilityId?: string;
  assetId?: string;
  boundaryCode?: string;
  phcType?: string;
  applicationStatus: string;
  tenantId: string;
  isPotentialDuplicate?: boolean;
  boundary?: { facilityCode?: string };
  reporter?: InboxIncidentReporter;
}

export interface InboxItem {
  businessObject: {
    incident?: InboxIncident;
    slaRemaining?: number;
    totalSlaRemaining?: number;
    /** Display name of whoever holds the ticket now, filled in by the inbox service. */
    currentOwner?: string;
    /** Vendor organisation of the current assignee, added by the inbox service (Livelihood). */
    assigneeOrgName?: string;
    /** True when the inbox could not look up the assignee's vendor organisation. */
    assigneeOrgUnavailable?: boolean;
  };
  ProcessInstance?: {
    assignes?: Array<{ uuid?: string; name?: string }>;
  };
}

export interface InboxStatusMapEntry {
  statusid: string;
  count: number;
}

export interface InboxSearchResponse {
  items: InboxItem[];
  totalCount: number;
  nearingSlaCount?: number;
  statusMap?: InboxStatusMapEntry[];
}

export interface InboxRow {
  incidentId: string;
  incidentType: string;
  incidentSubType: string;
  status: string;
  /** Localisation key of the facility (`Boundary_<facilityCode>`), or "-". */
  facility: string;
  taskOwner: string;
  /** Days left as a number string, SLA_OVERDUE_MARKER, or "-" when no SLA applies to this user. */
  sla: string;
  tenantId: string;
  potentialDuplicate: boolean;
}

export interface InboxDataResult {
  combinedRes: InboxRow[];
  total: number;
  statusArray: InboxStatusMapEntry[];
}

export interface ComplaintTypeOption {
  key: string;
  name: string;
  menuPath?: string;
  serviceCode?: string;
}

