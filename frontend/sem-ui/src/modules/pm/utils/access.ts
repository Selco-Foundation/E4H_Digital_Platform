import { isProjectManager, PROJECT_MANAGER_ROLE } from "@/shared";

/** The installation-ui PM module serves the project manager only. */
export const PM_ROLES = [PROJECT_MANAGER_ROLE] as const;

export const hasPmAccess = isProjectManager;

/**
 * The role PM screens act as where the server scopes results per role, e.g. facility search, and
 * whose jurisdictions narrow the places PM's pickers offer.
 */
export const PM_ACTING_ROLE = PROJECT_MANAGER_ROLE;
