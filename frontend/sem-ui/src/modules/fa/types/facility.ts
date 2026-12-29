/** A facility as facility-service sends it. An update sends the whole record back, so unknown fields are kept. */
export interface FacilityRecord {
  facility_id?: string;
  facility_name?: string;
  facility_category?: string;
  facility_type?: string;
  facility_poc_name?: string | null;
  facility_poc_username?: string | null;
  facility_poc_phone?: string | null;
  facility_poc_email?: string | null;
  hfr_id?: string | null;
  nin_id?: string | null;
  isActive?: boolean;
  isOnmReady?: boolean;
  address?: { latitude?: number | null; longitude?: number | null } | null;
  boundary?: { state?: string; district?: string; block?: string } | null;
  facility_details?: { solar_solution_design_type?: string } | null;
  [field: string]: unknown;
}

export interface FacilitySearchResponse {
  facilities?: FacilityRecord[];
  totalCount?: number;
}

/** The `Facility` criteria of `/v2/facility/_bulk-search`. */
export interface FacilitySearchCriteria {
  tenantId: string[];
  facilityIds?: string[];
  state?: string[];
  district?: string[];
  block?: string[];
  /** The picked facilities: each facility is itself a boundary. */
  boundaryCodes?: string[];
  /** Partial match on name, HFR ID, NIN or PoC username. */
  searchText?: string;
  limit?: number;
  offset?: number;
}

export interface NewFacility {
  tenant_id: string;
  facility_name: string;
  facility_category: string;
  facility_type: string;
  isActive: boolean;
  isOnmReady: boolean;
  blockBoundaryCode: string;
  vendor_code?: string;
  address: { tenantId: string; latitude?: number; longitude?: number };
  facility_poc_name: string;
  facility_poc_username?: string;
  facility_poc_phone: string;
  facility_poc_email?: string;
  hfr_id?: string;
  nin_id?: string;
  facility_details: { solar_solution_design_type: string };
}

/** The stored record with the edited fields on top. `blockBoundaryCode` only when the facility moves. */
export type FacilityUpdate = FacilityRecord & { tenant_id: string; blockBoundaryCode?: string };

/** `{code, name}`, as the pickers take it. */
export interface CodeName {
  code: string;
  name: string;
}

export interface FacilityTypeMaster extends CodeName {
  facilityCategory?: string;
}

/** A design type limited to some categories names them in either field. */
export interface DesignTypeMaster extends CodeName {
  facilityCategories?: string | string[];
  facilityCategory?: string | string[];
}

export interface FacilityMasters {
  categories: CodeName[];
  types: FacilityTypeMaster[];
  designTypes: DesignTypeMaster[];
}

export interface VendorOrganisationRecord {
  id?: string;
  code?: string;
  name?: string;
}

export interface VendorOrganisationResponse {
  organisations?: VendorOrganisationRecord[];
}

/** An HRMS v2 jurisdiction. One without roles applies to every role the employee holds. */
export interface FaJurisdiction {
  boundary?: string;
  boundaryType?: string;
  roles?: Array<{ code?: string }>;
}
