/** One registered health facility, as `/facility-service/v2/facility/_bulk-search` returns it: the fields the list reads. */
export interface RegistryFacility {
  /** The facility's id, e.g. "FAC/2026/53308". */
  facility_id?: string | null;
  facility_name?: string | null;
  facility_poc_name?: string | null;
  boundary?: { state?: string | null; district?: string | null; block?: string | null } | null;
}

export interface RegistryFacilitySearchResponse {
  facilities?: RegistryFacility[];
  totalCount?: number;
}

/** `_bulk-search`'s `Facility` criteria, as the facilities list sends them. */
export interface RegistryFacilitySearchCriteria {
  tenantId: string[];
  limit: number;
  offset: number;
  /** Boundary codes of each level; facilities under any of them. */
  state?: string[];
  district?: string[];
  block?: string[];
  /** Facility boundary codes. */
  boundaryCodes?: string[];
  /** Partial, case-insensitive match on the name, HFR ID, NIN ID or PoC username. */
  searchText?: string;
}

/** One row of the facilities list, as installation-ui shows it. */
export interface FacilityListItem {
  id: string;
  facilityName: string;
  /** Boundary codes; empty when the facility has none. */
  state: string;
  district: string;
  block: string;
  pocName: string;
}

export interface FacilityListResult {
  facilities: FacilityListItem[];
  totalCount: number;
}

/** The facilities list's filters: boundary codes picked at each level. */
export interface FacilityRegistryFilters {
  state: string[];
  district: string[];
  block: string[];
  facility: string[];
}

export type FacilityRegistryFilterKey = keyof FacilityRegistryFilters;
