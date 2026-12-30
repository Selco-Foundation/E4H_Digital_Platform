import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchAmcPlans, searchAssessmentPlans, searchFieldPlans } from "../services/plan";
import type { PlanKind, PlanListResult } from "../types/plan";
import { hasPmAccess } from "../utils/access";
import { toAmcPlanItem, toAssessmentPlanItem, toFieldPlanItem } from "../utils/plan-mapping";

export interface UseProjectPlansOptions {
  pageOffset?: number;
  pageSize?: number;
}

/**
 * One kind of a project's plans, a page at a time. Tenants follow installation-ui: field plans are
 * searched on the state tenant, assessment and AMC plans on the employee's own tenant.
 */
export function useProjectPlans(kind: PlanKind, projectId: string | undefined, options: UseProjectPlansOptions = {}) {
  const { pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-project-plans", kind, stateTenantId, employeeTenantId, projectId, pageOffset, pageSize],
    enabled: Boolean(accessToken && employeeTenantId && projectId && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<PlanListResult> => {
      const page = { limit: pageSize, offset: pageOffset };

      if (kind === "field") {
        const data = await searchFieldPlans(
          { tenantId: stateTenantId, projectIds: [projectId!] },
          page,
          accessToken!,
          user,
        );
        return { plans: (data.FieldPlans ?? []).map(toFieldPlanItem), totalCount: data.TotalCount ?? 0 };
      }

      if (kind === "assessment") {
        const data = await searchAssessmentPlans(
          { tenantId: employeeTenantId!, projectId: projectId! },
          page,
          accessToken!,
          user,
        );
        const plans = (data.plans ?? []).map(toAssessmentPlanItem);
        return { plans, totalCount: data.pagination?.total ?? plans.length };
      }

      const data = await searchAmcPlans(
        { tenantId: employeeTenantId!, projectIds: [projectId!] },
        page,
        accessToken!,
        user,
      );
      return { plans: (data.AmcPlans ?? []).map(toAmcPlanItem), totalCount: data.TotalCount ?? 0 };
    },
  });
}
