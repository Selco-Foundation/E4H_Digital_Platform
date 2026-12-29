import type { Organisation, OrgRoleGroup } from "../types/organisation";

/** The role groups that belong to an organisation's type and sub type. A platform organisation has no sub type. */
export function roleGroupsForOrganisation(
  groups: OrgRoleGroup[],
  organisation: Pick<Organisation, "orgType" | "orgSubType"> | undefined,
): OrgRoleGroup[] {
  if (!organisation) {
    return [];
  }
  return groups.filter(
    (group) =>
      group.orgType === organisation.orgType && (group.orgSubType || undefined) === (organisation.orgSubType || undefined),
  );
}

/** A role group's value in the role filter and the URL. */
export function roleGroupKey(group: OrgRoleGroup): string {
  return group.code ?? group.name;
}

/** Every role granted by the picked groups, once each. */
export function roleCodesOfGroups(groups: OrgRoleGroup[], pickedKeys: string[]): string[] {
  return [
    ...new Set(groups.filter((group) => pickedKeys.includes(roleGroupKey(group))).flatMap((group) => group.roleCodes ?? [])),
  ];
}

/** The groups a user holds. A group counts only when the user has every role in it. */
export function heldRoleGroups(groups: OrgRoleGroup[], roleCodes: string[]): OrgRoleGroup[] {
  return groups.filter((group) => group.roleCodes?.length && group.roleCodes.every((code) => roleCodes.includes(code)));
}
