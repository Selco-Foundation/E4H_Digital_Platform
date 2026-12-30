import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import type { RejectionReasonOption } from "../types/rejection-reason";
import { sortReasonOptions } from "../utils/rejection-reasons";

/** The reasons a reviewer can pick from to reject part of a report, "Other" last. */
export function useRejectionReasonOptions() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["ir-rejection-reason-master", tenantId()],
    enabled: Boolean(accessToken),
    queryFn: () => fetchMdmsMasters(tenantId(), "Installation", ["RejectionReasons"], accessToken!, user),
    select: (masters): RejectionReasonOption[] => {
      const reasons = (masters.RejectionReasons ?? []) as Array<{ code?: string; name?: string }>;
      return sortReasonOptions(
        reasons.flatMap((reason) =>
          reason.name ? [{ code: reason.code ?? reason.name, name: reason.name }] : [],
        ),
      );
    },
  });
}
