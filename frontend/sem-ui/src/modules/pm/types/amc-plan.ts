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
  amcPlanIds?: string[];
}
