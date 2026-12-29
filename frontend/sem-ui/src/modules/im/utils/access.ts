import { ROLES_WITH_OWN_INBOX_WORK, type ReporterType } from "../constants/inbox";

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

/**
 * The IM roles whose jurisdictions scope what IM shows, sent as `x-acting-role` (micro-ui's
 * IM_SCOPE_ROLES). Grants for other products' roles must not widen anything here.
 */
export const IM_SCOPE_ROLES = [
  "COMPLAINT_FACILITATOR_1",
  "COMPLAINT_FACILITATOR_2",
  "COMPLAINT_ASSESSOR",
  "COMPLAINT_RESOLVER",
  "COMPLAINANT",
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
 * A facility user (reporter type HCR): COMPLAINANT with no other IM role. Their inbox splits
 * tickets By Me / By CRM / By RMS instead of Assigned to me / All.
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
 * Raise a Ticket as one form (micro-ui's layout) instead of the four-step wizard: anyone who can
 * raise tickets but isn't a facility user, i.e. CRM, who know the system well.
 */
export function usesSingleRaiseForm(roles: Array<{ code?: string }> | undefined): boolean {
  return canCreateIncident(roles) && !isFacilityUser(roles);
}

/** Whether the inbox opens on the "Assigned to me" tab for this user. */
export function defaultsToAssignedToMe(roles: Array<{ code?: string }> | undefined): boolean {
  return ROLES_WITH_OWN_INBOX_WORK.some((role) => hasRole(roles, role));
}

/** Who reviews registered-mobile-number change requests: the CRM (micro-ui's isCrmUser). */
export const MOBILE_CHANGE_REVIEWER_ROLES = ["COMPLAINT_ASSESSOR"] as const;

export function canReviewMobileChanges(roles: Array<{ code?: string }> | undefined): boolean {
  return MOBILE_CHANGE_REVIEWER_ROLES.some((role) => hasRole(roles, role));
}
