/** One scheduled AMC visit, as `/asset-amc/v1/visit/_search` returns it: the fields the PM pages read. */
export interface ScheduledVisit {
  id: string;
  status?: string | null;
  facility?: {
    facility_name?: string | null;
    additionalDetails?: { boundary?: { district?: string | null; block?: string | null } | null } | null;
  } | null;
  assignments?: Array<{ user?: { name?: string | null } | null }> | null;
}

export interface ScheduledVisitSearchResponse {
  ScheduledVisits?: ScheduledVisit[];
  TotalCount?: number;
}

/** `/asset-amc/v1/visit/_search`'s criteria, as the visits list sends them. */
export interface AmcVisitSearchCriteria {
  tenantId: string;
  amcConfigurationIds?: string[];
  statuses?: string[];
  /** Partial, case-insensitive match. */
  searchText?: string;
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
