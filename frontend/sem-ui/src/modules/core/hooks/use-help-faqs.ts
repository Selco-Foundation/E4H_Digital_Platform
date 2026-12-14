import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { FAQS_MDMS_MASTER, HELP_MDMS_MODULE, HELP_MDMS_MODULE_KEY } from "../constants/help";
import { toHelpFaqs } from "../utils/help-content";

/** FAQs from `common-masters.faqs` (the module's `faqs`). */
export function useHelpFaqs() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["core-help-faqs", stateTenantId],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(
        stateTenantId,
        HELP_MDMS_MODULE,
        [FAQS_MDMS_MASTER],
        accessToken!,
        user,
      );
      return toHelpFaqs(masters[FAQS_MDMS_MASTER], HELP_MDMS_MODULE_KEY);
    },
  });
}
