import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { MASTER_STALE_MS } from "../constants/config";
import { fetchAssessmentFacility } from "../services/activity";
import type { AssessmentFormSchema } from "../types/assessment";

/** A facility's assessment, or null when there is none with this id. */
export function useAssessmentFacility(planFacilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-assessment", planFacilityId],
    enabled: Boolean(accessToken && planFacilityId),
    queryFn: async () => (await fetchAssessmentFacility(planFacilityId, accessToken!, user)).facility ?? null,
  });
}

/** The assessment forms of the mobile app, which name and order the answers. */
export function useAssessmentFormSchemas() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-assessment-forms", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: MASTER_STALE_MS,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(
        tenantId(),
        "assessment",
        ["AssessmentMobileFormSchema"],
        accessToken!,
        user,
      );
      return (masters.AssessmentMobileFormSchema ?? []) as AssessmentFormSchema[];
    },
  });
}
