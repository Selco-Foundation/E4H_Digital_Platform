import {
  approveMobileChangeRequest,
  rejectMobileChangeRequest,
  tenantId,
  useAuthStore,
} from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MobileChangeDecision } from "../utils/mobile-change-review";
import { MOBILE_CHANGE_QUEUE_KEY } from "./use-mobile-change-queue";

interface DecisionInput {
  decision: MobileChangeDecision;
  id: string;
  comment?: string;
}

/**
 * The CRM's Approve / Reject on a pending request (micro-ui's `approve` and `reject` actions).
 * Refetches the queue on success and on failure: a failure can mean another CRM decided it
 * first (NOT_PENDING), and the refetch then shows the real state.
 */
export function useMobileChangeDecision() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation<unknown, unknown, DecisionInput>({
    mutationFn: ({ decision, id, comment }) => {
      const call = decision === "APPROVE" ? approveMobileChangeRequest : rejectMobileChangeRequest;
      return call({ id, comment, tenantId: user?.tenantId || tenantId() }, accessToken ?? "", user);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: [MOBILE_CHANGE_QUEUE_KEY] }),
  });
}
