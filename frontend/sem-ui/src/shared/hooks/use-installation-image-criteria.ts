import { useQuery } from "@tanstack/react-query";
import { fetchMdmsMasters } from "../api/mdms";
import { tenantId } from "../config/global-config";
import { useAuthStore } from "../stores/auth-store";
import type { InstallationImageCriterion } from "../types/facility-review";
import {
  criteriaForSystemType,
  type InstallationImageMasterEntry,
} from "../utils/activity-review/installation-images";

/** The installation images the field team had to take for a system type, in order. */
export function useInstallationImageCriteria(systemType: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["installation-image-master", tenantId()],
    enabled: Boolean(accessToken),
    queryFn: () => fetchMdmsMasters(tenantId(), "common-masters", ["InstallationImages"], accessToken!, user),
    select: (masters): InstallationImageCriterion[] => {
      const images = masters.InstallationImages as Array<{ InstallationImage?: InstallationImageMasterEntry[] }>;
      return criteriaForSystemType(images?.[0]?.InstallationImage ?? [], systemType);
    },
  });
}
