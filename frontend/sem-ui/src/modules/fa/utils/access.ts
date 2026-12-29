import { hasRole, type RoleLike } from "@/shared";

/** The role these screens act as. Facility search is scoped by role, so it is also sent with the request. */
export const FACILITY_ADMIN = "FACILITY_ADMIN";

export function hasFaAccess(roles: RoleLike[] | undefined): boolean {
  return hasRole(roles, FACILITY_ADMIN);
}
