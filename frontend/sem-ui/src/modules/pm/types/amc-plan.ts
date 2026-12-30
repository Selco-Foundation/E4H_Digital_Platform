/** Where the AMC applies: districts and blocks of the project's state. */
export interface AmcGeographyForm {
  districtCodes: string[];
  blockCodes: string[];
}

/** Who does an AMC's work, as `/asset-amc/v1/configuration/_search` returns it. */
export interface AmcConfigurationAssignment {
  id?: string;
  /** The user's uuid. */
  assignedUser?: string | null;
  role?: { code?: string; name?: string } | null;
  pocNumber?: string | null;
  auditDetails?: { createdTime?: number } | null;
}

/** A place stored as its code, or as an object holding the code. */
type StoredBoundary = string | { code?: string } | null;

/** One facility's AMC; every configuration of a plan shares its places and assignments. */
export interface AmcConfiguration {
  id: string;
  amcPlanId?: string;
  /** Stored as an object, or by older records as its JSON text. */
  geographyDetails?:
    | { state?: StoredBoundary; districts?: StoredBoundary[] | null; blocks?: StoredBoundary[] | null }
    | string
    | null;
  assignments?: AmcConfigurationAssignment[] | null;
  facility?: { facility_id?: string | null; facility_name?: string | null } | null;
  project?: { name?: string | null } | null;
  assetTypes?: Array<{ code?: string; name?: string }> | null;
  durationMonths?: number | null;
  visitFrequencyMonths?: number | null;
  /** Epoch millis. */
  configurationStartDate?: number | null;
  /** ACTIVE, EXPIRED or CANCELLED. */
  status?: string | null;
  /** The organisation doing the visits. */
  vendor?: { name?: string | null } | null;
  /** How many visits the AMC has in all, and how many are approved. */
  totalVisits?: number | null;
  completedVisits?: number | null;
  /** The assets the AMC covers. */
  assetsAmc?: Array<{ asset?: { serialNumber?: string | null } | null }> | null;
}

/** One row of the AMCs list, as installation-ui shows it. */
export interface AmcConfigurationListItem {
  id: string;
  facilityName: string;
  facilityId: string;
  projectName: string;
  assetTypes: Array<{ name: string }>;
  durationMonths: string;
  visitFrequencyMonths: string;
  /** "05 January 2026", or "-". */
  startDate: string;
  /** The status code; empty when it has none. */
  status: string;
}

export interface AmcConfigurationListResult {
  configurations: AmcConfigurationListItem[];
  totalCount: number;
}

export interface AmcConfigurationSearchResponse {
  AmcConfigurations?: AmcConfiguration[];
  TotalCount?: number;
}

/** One assigned user as the AMC ingestion reads it. */
export interface AmcUserInfo {
  uuid: string;
  name: string;
  emailId: string;
  assignedTo: string;
  assignedBy: string;
  projectId: string;
  activityId: string;
  activityCode: string;
  pocNumber: string;
  organizationId: string;
  organizationName: string;
  role: { code: string; name: string };
  roles: Array<{ code: string; name: string }>;
}

/** One organisation's users in the AMC ingestion's `user_info_list`. */
export interface AmcVendorUsers {
  vendorId: string;
  vendor: string;
  activityCode: string;
  users: AmcUserInfo[];
}

/** `/asset-amc/v1/configuration/_search`'s criteria. */
export interface AmcConfigurationSearchCriteria {
  tenantId: string;
  ids?: string[];
  amcPlanIds?: string[];
  /** Registry facility ids: the AMCs of those facilities. */
  facilityIds?: string[];
  /** Partial, case-insensitive match on the facility's name or the project's name or number. */
  searchText?: string;
}
