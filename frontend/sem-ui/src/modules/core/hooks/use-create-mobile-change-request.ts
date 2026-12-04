import { tenantId, useAuthStore } from "@/shared";
import { useMutation } from "@tanstack/react-query";
import { createMobileChangeRequest } from "../services/mobile-change-request";

/**
 * Raises a "change my registered mobile number" request for the signed-in
 * user. Tenant as in micro-ui (`mobileChangeTenantId`): the user's own tenantId,
 * else the state-level tenant. Resolves with the raw _create response;
 * on failure the axios error is passed through for `mobileChangeErrorMessage`.
 */
export function useCreateMobileChangeRequest() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);

  const mutation = useMutation<unknown, unknown, string>({
    mutationFn: (newMobileNumber) =>
      createMobileChangeRequest(
        { tenantId: user?.tenantId || tenantId(), newMobileNumber },
        accessToken ?? "",
        user,
      ),
  });

  return { ...mutation, canSubmit: Boolean(accessToken) };
}
