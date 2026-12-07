import { tenantId, useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createMobileChangeRequest } from "../services/mobile-change-request";
import { MOBILE_CHANGE_REQUESTS_KEY } from "./use-mobile-change-requests";

/**
 * Raises a "change my registered mobile number" request for the signed-in
 * user. Tenant as in micro-ui (`mobileChangeTenantId`): the user's own tenantId,
 * else the state-level tenant. Resolves with the raw _create response;
 * on failure the axios error is passed through for `mobileChangeErrorMessage`.
 * Refetches the user's requests either way, as micro-ui does, so the profile
 * tile shows the new pending request (or the one that blocked this one).
 */
export function useCreateMobileChangeRequest() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const queryClient = useQueryClient();

  const mutation = useMutation<unknown, unknown, string>({
    mutationFn: (newMobileNumber) =>
      createMobileChangeRequest(
        { tenantId: user?.tenantId || tenantId(), newMobileNumber },
        accessToken ?? "",
        user,
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [MOBILE_CHANGE_REQUESTS_KEY] }),
  });

  return { ...mutation, canSubmit: Boolean(accessToken) };
}
