import { tenantId, useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { cancelMobileChangeRequest } from "../services/mobile-change-request";
import { MOBILE_CHANGE_REQUESTS_KEY } from "./use-mobile-change-requests";

/**
 * Cancels the signed-in user's pending request (micro-ui's `cancel` action).
 * Refetches the requests on success and on failure: a failure can mean the
 * CRM acted first (NOT_PENDING), and the refetch then shows the real state.
 */
export function useCancelMobileChangeRequest() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  return useMutation<unknown, unknown, string>({
    mutationFn: (id) =>
      cancelMobileChangeRequest(
        { id, tenantId: user?.tenantId || tenantId() },
        accessToken ?? "",
        user,
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [MOBILE_CHANGE_REQUESTS_KEY] }),
  });
}
