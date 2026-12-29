import type { OrgJurisdictionRecord, OrgRole, OrgRoleGroup } from "../types/organisation";

/*
 * How each role relates to where a user works, from its MDMS `Organisation.OrgRoles` record. The API
 * applies the same rules (vendor-registry's JurisdictionRoleRules), so keep the two in step. A role
 * without a record, or a record without the fields, is not restricted.
 */

function findRole(code: string, orgRoles: OrgRole[]): OrgRole | undefined {
  return orgRoles.find((role) => role.code === code);
}

function isScopedRole(code: string, orgRoles: OrgRole[]): boolean {
  return findRole(code, orgRoles)?.jurisdictionScoped !== false;
}

/** The role's name for a message, or its code when MDMS doesn't name it. */
export function roleName(code: string, orgRoles: OrgRole[]): string {
  return findRole(code, orgRoles)?.name || code;
}

/** Whether any role in the group depends on where the user works. */
export function isScopedGroup(group: OrgRoleGroup, orgRoles: OrgRole[]): boolean {
  return (group.roleCodes ?? []).some((code) => isScopedRole(code, orgRoles));
}

/** True when no role held depends on where the user works. Holding no roles doesn't count. */
export function areAllRolesUnscoped(roleCodes: string[], orgRoles: OrgRole[]): boolean {
  return roleCodes.length > 0 && !roleCodes.some((code) => isScopedRole(code, orgRoles));
}

const namedRoleCodes = (jurisdiction: OrgJurisdictionRecord): string[] =>
  (jurisdiction.roles ?? []).flatMap((role) => (role.code ? [role.code] : []));

/** The first role this jurisdiction applies to that may not be given at its level. */
export function findRoleNotAllowedAtLevel(
  jurisdiction: OrgJurisdictionRecord,
  userRoleCodes: string[],
  orgRoles: OrgRole[],
): string | undefined {
  const named = namedRoleCodes(jurisdiction);
  return (named.length ? named : userRoleCodes).find((code) => {
    const levels = findRole(code, orgRoles)?.allowedJurisdictionLevels;
    return isScopedRole(code, orgRoles) && levels && !levels.includes(jurisdiction.boundaryType ?? "");
  });
}

/** The first role held that depends on where the user works, but that no active jurisdiction covers. */
export function findRoleWithoutJurisdiction(
  jurisdictions: OrgJurisdictionRecord[],
  userRoleCodes: string[],
  orgRoles: OrgRole[],
): string | undefined {
  const active = jurisdictions.filter((jurisdiction) => jurisdiction.isActive).map(namedRoleCodes);
  return userRoleCodes.find(
    (code) => isScopedRole(code, orgRoles) && !active.some((named) => !named.length || named.includes(code)),
  );
}
