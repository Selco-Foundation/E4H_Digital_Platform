import { hasRole, type AuthUser, type RoleLike } from "@/shared";
import type { OrgRoleGroup, OrgUser } from "../types/organisation";

/**
 * Manages every organisation. Not the same as `ORG_ADMIN` below: the two codes share words, and
 * mixing them up would give platform-wide access.
 */
const PLATFORM_ADMIN = "ORG_PLATFORM_ADMIN";

export function isOrgPlatformAdmin(roles: RoleLike[] | undefined): boolean {
  return hasRole(roles, PLATFORM_ADMIN);
}

/** An `ORG_ADMIN` limited to one organisation. Also holding `ORG_PLATFORM_ADMIN` lifts the limit, as in the API. */
function isScopedOrgAdmin(roles: RoleLike[] | undefined): boolean {
  return hasRole(roles, "ORG_ADMIN") && !isOrgPlatformAdmin(roles);
}

/** An admin of one organisation: `VENDOR_ADMIN` for a vendor, `ORG_ADMIN` for a platform organisation. */
export function isSingleOrgAdmin(roles: RoleLike[] | undefined): boolean {
  return hasRole(roles, "VENDOR_ADMIN") || isScopedOrgAdmin(roles);
}

/** Whether the menus offer the organisation lists. A single-organisation admin gets their own organisation instead. */
export function showsOrgLists(roles: RoleLike[] | undefined): boolean {
  return isOrgPlatformAdmin(roles) && !isSingleOrgAdmin(roles);
}

export function hasOrgAccess(roles: RoleLike[] | undefined): boolean {
  return isOrgPlatformAdmin(roles) || isSingleOrgAdmin(roles);
}

/**
 * Whether to offer Edit and Delete on a user. An `ORG_ADMIN` can't touch a platform admin: that role is
 * not in their list, so saving would strip it.
 */
export function canManageOrgUser(callerRoles: RoleLike[] | undefined, target: Pick<OrgUser, "roleCodes">): boolean {
  return !(isScopedOrgAdmin(callerRoles) && target.roleCodes.includes(PLATFORM_ADMIN));
}

/** Whether the edit form offers a new password: never for yourself, and only a platform admin may set another's. */
export function canResetOrgUserPassword(
  caller: AuthUser | null | undefined,
  target: Pick<OrgUser, "userId" | "roleCodes">,
): boolean {
  if (!target.userId || target.userId === caller?.uuid) {
    return false;
  }
  return (
    isOrgPlatformAdmin(caller?.roles) || (isSingleOrgAdmin(caller?.roles) && !target.roleCodes.includes(PLATFORM_ADMIN))
  );
}

/**
 * The role groups to offer on the user form. The API lets no one grant `ORG_PLATFORM_ADMIN`, so it is left
 * out, except for a user who already holds it: saving without it would take the role away.
 */
export function assignableRoleGroups(
  groups: OrgRoleGroup[],
  callerRoles: RoleLike[] | undefined,
  editedRoleCodes: string[] = [],
): OrgRoleGroup[] {
  if (!isScopedOrgAdmin(callerRoles) && editedRoleCodes.includes(PLATFORM_ADMIN)) {
    return groups;
  }
  return groups.filter((group) => !group.roleCodes?.includes(PLATFORM_ADMIN));
}
