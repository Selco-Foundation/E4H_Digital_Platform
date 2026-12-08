import type { ReporterType } from "../constants/inbox";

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

// In E4H only the complainant raises tickets (micro-ui ComplaintLinks: accessTo COMPLAINANT).
const INCIDENT_CREATE_ROLES = ["COMPLAINANT"] as const;

export function canCreateIncident(roles: Array<{ code?: string }> | undefined): boolean {
  return INCIDENT_CREATE_ROLES.some((role) => hasRole(roles, role));
}

/**
 * A facility user (reporter type HCR): COMPLAINANT with no other IM role. Their inbox splits their
 * tickets By Me / By CRM / By RMS; every other role sees only the tickets assigned to them.
 */
export function isFacilityUser(roles: Array<{ code?: string }> | undefined): boolean {
  return (
    hasRole(roles, "COMPLAINANT") &&
    (roles ?? []).every((role) => role.code === "EMPLOYEE" || role.code === "COMPLAINANT")
  );
}

/** The reporter type the inbox filters on when none is picked: "By Me" for a facility user. */
export function defaultReporterType(roles: Array<{ code?: string }> | undefined): ReporterType | undefined {
  return isFacilityUser(roles) ? "HCR" : undefined;
}

/**
 * Whether the inbox lists only the tickets assigned to this user: every role except a facility
 * user. There is no "All" view; what "assigned to me" means per role is the backend's decision.
 */
export function showsAssignedTicketsOnly(roles: Array<{ code?: string }> | undefined): boolean {
  return !isFacilityUser(roles);
}
