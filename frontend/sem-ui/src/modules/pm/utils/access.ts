import { isProjectManager, PROJECT_MANAGER_ROLE } from "@/shared";

/** The installation-ui PM module serves the project manager only. */
export const PM_ROLES = [PROJECT_MANAGER_ROLE] as const;

export const hasPmAccess = isProjectManager;
