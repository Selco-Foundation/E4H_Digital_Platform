import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_PASSWORD_PATTERN,
  PROFILE_VALIDATION_MDMS_MASTER,
  PROFILE_VALIDATION_MDMS_MODULE,
  toPasswordPattern,
} from "../utils/password-validation";

/**
 * The password rule for the profile's change-password form, from MDMS
 * (commonUiConfig.UserProfileValidationConfig) as in micro-ui, with micro-ui's
 * default until it loads or when the master has none.
 */
export function usePasswordValidationPattern(): RegExp {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  const { data } = useQuery({
    queryKey: ["core-password-validation-pattern", stateTenantId],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(
        stateTenantId,
        PROFILE_VALIDATION_MDMS_MODULE,
        [PROFILE_VALIDATION_MDMS_MASTER],
        accessToken!,
        user,
      );
      return toPasswordPattern(masters[PROFILE_VALIDATION_MDMS_MASTER]);
    },
  });

  return data ?? DEFAULT_PASSWORD_PATTERN;
}
