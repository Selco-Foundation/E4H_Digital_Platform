import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import type { InstallationImageCriterion, RejectionReasonOption } from "../types/facility-review";
import { criteriaForSystemType, type InstallationImageMasterEntry } from "../utils/installation-images";
import { sortReasonOptions } from "../utils/rejection-reasons";

/** The installation images the field team had to take for a system type, in order. */
export function useInstallationImageCriteria(systemType: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["ir-installation-image-master", tenantId()],
    enabled: Boolean(accessToken),
    queryFn: () => fetchMdmsMasters(tenantId(), "common-masters", ["InstallationImages"], accessToken!, user),
    select: (masters): InstallationImageCriterion[] => {
      const images = masters.InstallationImages as Array<{ InstallationImage?: InstallationImageMasterEntry[] }>;
      return criteriaForSystemType(images?.[0]?.InstallationImage ?? [], systemType);
    },
  });
}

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
