import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchActivityAssignments } from "../services/installation-plan";
import type { InstallationPlanSearchResult } from "../types/installation-plan";
import { hasIrAccess, IR_REVIEWER_ROLE } from "../utils/access";
import { toInstallationPlan } from "../utils/installation-plan-mapping";

export interface UseInstallationPlansOptions {
  /** Partial, case-insensitive match on the plan name. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
  /** Activity assignment ids, to read one plan. */
  ids?: string[];
}

/** The plans assigned to the signed-in reviewer, as installation-ui's QC inbox lists them. */
export function useInstallationPlans(options: UseInstallationPlansOptions = {}) {
  const { searchText, pageOffset = 0, pageSize = 10, ids } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const enabled = Boolean(accessToken && employeeTenantId && user?.uuid && hasIrAccess(user?.roles));

  return useQuery({
    queryKey: ["ir-installation-plans", employeeTenantId, user?.uuid, searchText, pageOffset, pageSize, ids],
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<InstallationPlanSearchResult> => {
      const data = await searchActivityAssignments(
        {
          tenantId: employeeTenantId!,
          roles: [IR_REVIEWER_ROLE],
          // Own assignments only: a project manager who also reviews would otherwise get every
          // reviewer's plans in their projects.
          assignedTo: user!.uuid,
          ...(searchText ? { searchText } : {}),
          ...(ids?.length ? { ids } : {}),
        },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );

      return {
        plans: (data.ActivityAssignment ?? []).map(toInstallationPlan),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}
