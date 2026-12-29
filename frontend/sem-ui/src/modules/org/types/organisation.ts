export type OrgType = "PLATFORM" | "VENDOR";

/** An organisation as vendor-registry returns it (the fields these screens read). */
export interface OrganisationRecord {
  id?: string;
  code?: string;
  name?: string;
  orgType?: string;
  orgSubType?: string | null;
  orgStatus?: string;
  orgPocName?: string;
  orgPocPhone?: string;
  orgPocEmail?: string;
  orgPocUsername?: string;
}

/** An organisation as `_create` and `_update` take it. An update sends the stored record with the changes on top. */
export interface OrganisationPayload extends OrganisationRecord {
  tenantId: string;
  /** Sent only when one was typed: blank means "generate one" on create and "unchanged" on update. */
  orgPocPassword?: string;
  isActive: boolean;
  /** Required by the API, which fails without a list. Always empty, as in installation-ui. */
  orgAddress: [];
}

export interface OrganisationSearchResponse {
  organisations?: OrganisationRecord[];
  TotalCount?: number;
}

/** An organisation's user as vendor-registry returns it (the fields these screens read). */
export interface OrgUserRecord {
  id?: string;
  userId?: string;
  organizationId?: string;
  user?: {
    uuid?: string;
    name?: string;
    userName?: string;
    mobileNumber?: string;
    emailId?: string;
    roles?: Array<{ code?: string; name?: string }>;
    jurisdiction?: OrgJurisdictionRecord[];
  };
}

/** A role as the API takes and returns it. */
export interface RoleRef {
  code: string;
  name?: string;
  tenantId?: string;
}

/** A place a user works in, and which of their roles it applies to, as HRMS stores it. */
export interface OrgJurisdictionRecord {
  id?: string;
  hierarchy?: string;
  boundary?: string;
  boundaryType?: string;
  tenantId?: string;
  isActive?: boolean;
  /** Empty or absent means every role the user holds. */
  roles?: Array<{ code?: string; name?: string }> | null;
}

/** The `user` of a user `_create` or `_update`. An update changes only these fields. */
export interface OrgUserPayload {
  name: string;
  userName: string;
  mobileNumber: string;
  emailId: string;
  tenantId: string;
  roles: RoleRef[];
  /** The whole list: a saved one being removed is sent with `isActive: false`. */
  jurisdiction: OrgJurisdictionRecord[];
  /** Sent only when one was typed: blank means "generate one" on create and "unchanged" on update. */
  password?: string;
}

export interface OrgUserSaveResponse {
  /** Whether the login-details email went out. Absent when no password was set. */
  credentialsEmailSent?: boolean | null;
}

export interface OrgUserSearchResponse {
  OrgUsers?: OrgUserRecord[];
  TotalCount?: number;
}

export interface Organisation {
  id: string;
  code?: string;
  name: string;
  orgType?: OrgType;
  /** Set for vendor organisations only; a platform organisation has none. */
  orgSubType?: string;
  /** An MDMS `Organisation.OrgStatus` code. */
  status?: string;
  pocName?: string;
  pocPhone?: string;
  pocEmail?: string;
  pocUsername?: string;
}

export interface OrgUser {
  /** The organisation-user link's id, which is not the user's own uuid. */
  orgUserId: string;
  userId: string;
  name?: string;
  userName?: string;
  mobileNumber?: string;
  emailId?: string;
  roleCodes: string[];
  jurisdictions: OrgJurisdictionRecord[];
}

/** An MDMS `Organisation.OrgRoleGroups` entry: one choice in the roles list, granting every role in `roleCodes`. */
export interface OrgRoleGroup {
  code?: string;
  name: string;
  orgType?: string;
  orgSubType?: string | null;
  roleCodes?: string[];
}

/** An MDMS `Organisation.OrgRoles` entry: a role, and how it relates to where the user works. */
export interface OrgRole {
  code?: string;
  name?: string;
  /** `false`: where the user works doesn't decide what this role sees, so it needs no jurisdiction. */
  jurisdictionScoped?: boolean;
  /** The boundary types this role may be given at. Absent: any. */
  allowedJurisdictionLevels?: string[];
}
