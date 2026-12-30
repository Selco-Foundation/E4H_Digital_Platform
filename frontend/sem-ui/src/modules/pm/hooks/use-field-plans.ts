import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchFieldPlans } from "../services/plan";
import type { FieldPlanDetail, PlanListResult } from "../types/plan";
import { hasPmAccess } from "../utils/access";
import { toFieldPlanDetail, toFieldPlanItem } from "../utils/plan-mapping";

export interface UseFieldPlansOptions {
  /** Partial, case-insensitive match on the plan's name. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
}

/** Every field plan, a page at a time, searched on the state tenant as installation-ui does. */
export function useFieldPlans(options: UseFieldPlansOptions = {}) {
  const { searchText, pageOffset = 0, pageSize = 10 } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-field-plans", stateTenantId, searchText, pageOffset, pageSize],
    enabled: Boolean(accessToken && hasPmAccess(user?.roles)),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<PlanListResult> => {
      const data = await searchFieldPlans(
        { tenantId: stateTenantId, ...(searchText ? { searchText } : {}) },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return { plans: (data.FieldPlans ?? []).map(toFieldPlanItem), totalCount: data.TotalCount ?? 0 };
    },
  });
}

/** One field plan by id; null when it isn't found. */
export function useFieldPlan(fieldPlanId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-field-plan", stateTenantId, fieldPlanId],
    enabled: Boolean(accessToken && fieldPlanId && hasPmAccess(user?.roles)),
    queryFn: async (): Promise<FieldPlanDetail | null> => {
      const data = await searchFieldPlans(
        { tenantId: stateTenantId, ids: [fieldPlanId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const row = data.FieldPlans?.[0];
      return row ? toFieldPlanDetail(row) : null;
    },
  });
}
