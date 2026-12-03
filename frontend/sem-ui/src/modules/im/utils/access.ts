import { ROLES_WITH_OWN_INBOX_WORK } from "../constants/inbox";

/** E4H IM roles, as in micro-ui's `Digit.Utils.pgrAccess`. */
export const IM_ROLES = [
  "COMPLAINT_RESOLVER",
  "COMPLAINT_ASSESSOR",
  "COMPLAINANT",
  "COMPLAINT_CLOSER",
  "COMPLAINT",
  "COMPLAINT_FACILITATOR_1",
  "COMPLAINT_FACILITATOR_2",
  "VIEWER",
] as const;

export function hasRole(
  roles: Array<{ code?: string }> | undefined,
  code: string,
): boolean {
  return roles?.some((role) => role.code === code) ?? false;
}

export function hasImAccess(roles: Array<{ code?: string }> | undefined): boolean {
  if (!roles?.length) {
    return false;
  }
  return roles.some(
    (role) => role.code && IM_ROLES.includes(role.code as (typeof IM_ROLES)[number]),
  );
}

export function isEndUser(roles: Array<{ code?: string }> | undefined): boolean {
  return (
    roles?.every((role) => role.code === "EMPLOYEE" || role.code === "COMPLAINANT") ?? false
  );
}

// In E4H only the complainant raises tickets (micro-ui ComplaintLinks: accessTo COMPLAINANT).
const INCIDENT_CREATE_ROLES = ["COMPLAINANT"] as const;

export function canCreateIncident(roles: Array<{ code?: string }> | undefined): boolean {
  return INCIDENT_CREATE_ROLES.some((role) => hasRole(roles, role));
}

export function isAssigneeScopedUser(
  roles: Array<{ code?: string }> | undefined,
): boolean {
  return hasRole(roles, "LIVELIHOOD_VENDOR") || hasRole(roles, "COMPLAINT_RESOLVER");
}

/** Whether the inbox opens on the "Assigned to me" tab for this user. */
export function defaultsToAssignedToMe(roles: Array<{ code?: string }> | undefined): boolean {
  return ROLES_WITH_OWN_INBOX_WORK.some((role) => hasRole(roles, role));
}
