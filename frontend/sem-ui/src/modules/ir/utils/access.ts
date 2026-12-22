/** The installation report reviewer (QC team), the only role the installation-ui QC module serves. */
export const IR_REVIEWER_ROLE = "INSTALLATION_REPORT_APPROVER_QC_TEAM";

export const IR_ROLES = [IR_REVIEWER_ROLE] as const;

export function hasIrAccess(roles: Array<{ code?: string }> | undefined): boolean {
  if (!roles?.length) {
    return false;
  }
  return roles.some(
    (role) => role.code && IR_ROLES.includes(role.code as (typeof IR_ROLES)[number]),
  );
}
