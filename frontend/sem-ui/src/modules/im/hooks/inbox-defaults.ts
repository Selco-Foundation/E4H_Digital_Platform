import type { AuthUser } from "@/shared";
import { isAssigneeScopedUser } from "../utils/access";

export function buildSummaryRoleFilters(
  user: AuthUser | null | undefined,
): Record<string, unknown> {
  const userUuid = user?.uuid ?? "";
  const roles = user?.roles;

  if (isAssigneeScopedUser(roles)) {
    return { assignee: userUuid };
  }

  return {};
}
