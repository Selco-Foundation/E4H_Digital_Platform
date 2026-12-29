import type { Organisation, OrganisationRecord, OrgType, OrgUser, OrgUserRecord } from "../types/organisation";

export function toOrganisation(record: OrganisationRecord): Organisation {
  return {
    id: record.id ?? "",
    code: record.code,
    name: record.name ?? "",
    orgType: record.orgType as OrgType | undefined,
    orgSubType: record.orgSubType ?? undefined,
    status: record.orgStatus,
    pocName: record.orgPocName,
    pocPhone: record.orgPocPhone,
    pocEmail: record.orgPocEmail,
    pocUsername: record.orgPocUsername,
  };
}

export function toOrgUser(record: OrgUserRecord): OrgUser {
  return {
    orgUserId: record.id ?? "",
    userId: record.user?.uuid ?? record.userId ?? "",
    name: record.user?.name,
    userName: record.user?.userName,
    mobileNumber: record.user?.mobileNumber,
    emailId: record.user?.emailId,
    roleCodes: (record.user?.roles ?? []).flatMap((role) => (role.code ? [role.code] : [])),
    jurisdictions: record.user?.jurisdiction ?? [],
  };
}
