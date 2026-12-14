import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import {
  DEFAULT_PROFILE_VALIDATION_CONFIG,
  PROFILE_VALIDATION_MDMS_MASTER,
  PROFILE_VALIDATION_MDMS_MODULE,
  toProfileValidationConfig,
  type ProfileValidationConfig,
} from "../utils/profile-validation";

/**
 * The profile's name, mobile number and password rules, from MDMS
 * (commonUiConfig.UserProfileValidationConfig) as in micro-ui, with micro-ui's
 * defaults until it loads or for any rule the master doesn't have.
 */
export function useProfileValidationConfig(): ProfileValidationConfig {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  const { data } = useQuery({
    queryKey: ["core-profile-validation-config", stateTenantId],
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
      return toProfileValidationConfig(masters[PROFILE_VALIDATION_MDMS_MASTER]);
    },
  });

  return data ?? DEFAULT_PROFILE_VALIDATION_CONFIG;
}
