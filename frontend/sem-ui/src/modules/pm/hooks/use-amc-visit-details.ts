import { fetchFileHeaders, fetchFileUrls, fetchMdmsMasters, tenantId, toReviewFile, useAuthStore, type ReviewFile } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchAmcFacilitySummaries, searchAmcVisits } from "../services/amc";
import type { AmcFacilitySummary, AmcFormConfig, AmcVisitView } from "../types/amc-visit";
import { hasPmAccess } from "../utils/access";
import { toAmcVisitView } from "../utils/amc-visit-details";

export const AMC_VISIT_DETAIL_QUERY_KEY = "pm-amc-visit-detail";

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  return { accessToken, user, employeeTenantId, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

/**
 * One AMC visit with its facility's AMC summary; null when no visit has that id. The summary only
 * adds the completed and lapsed numbers, so the page still shows when it can't be fetched.
 */
export function useAmcVisitView(visitId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_VISIT_DETAIL_QUERY_KEY, stateTenantId, visitId],
    enabled: enabled && Boolean(visitId),
    queryFn: async (): Promise<AmcVisitView | null> => {
      const data = await searchAmcVisits(
        { tenantId: stateTenantId, ids: [visitId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const visit = data.ScheduledVisits?.[0];
      if (!visit) {
        return null;
      }
      const facilityId = visit.facility?.id;
      let summary: AmcFacilitySummary | undefined;
      if (facilityId) {
        summary = await searchAmcFacilitySummaries({ tenantId: stateTenantId, facilityIds: [facilityId] }, accessToken!, user)
          .then((response) => response.FacilitiesAmcSummary?.[0])
          .catch(() => undefined);
      }
      return toAmcVisitView(visit, summary);
    },
  });
}

/** The visit report form from MDMS `AMC.FormConfig`: its first record, as installation-ui reads it. */
export function useAmcFormConfig(enabledWhen = true) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-amc-form-config", stateTenantId],
    enabled: enabled && enabledWhen,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AmcFormConfig | null> => {
      const masters = await fetchMdmsMasters(stateTenantId, "AMC", ["FormConfig"], accessToken!, user);
      return ((masters.FormConfig ?? [])[0] as AmcFormConfig | undefined) ?? null;
    },
  });
}

/** The visit report's photos' links, fetched once their section is opened. */
export function useAmcVisitImages(fileStoreIds: string[], enabledWhen: boolean) {
  const { accessToken, user, employeeTenantId, enabled } = useSession();

  return useQuery({
    queryKey: ["pm-amc-visit-images", employeeTenantId, fileStoreIds],
    enabled: enabled && enabledWhen && Boolean(employeeTenantId) && fileStoreIds.length > 0,
    queryFn: async (): Promise<string[]> => {
      const urls = await fetchFileUrls([...new Set(fileStoreIds)], employeeTenantId!, accessToken!, user);
      const urlById = new Map((urls.fileStoreIds ?? []).map((entry) => [entry.id, entry.url]));
      return fileStoreIds.map((id) => urlById.get(id)).filter((url): url is string => Boolean(url));
    },
  });
}

/** The installation form's link and size, fetched once its section is opened; null when it has no link. */
export function useAmcVisitReportFile(fileStoreId: string | undefined, enabledWhen: boolean) {
  const { accessToken, user, employeeTenantId, enabled } = useSession();

  return useQuery({
    queryKey: ["pm-amc-visit-report", employeeTenantId, fileStoreId],
    enabled: enabled && enabledWhen && Boolean(employeeTenantId && fileStoreId),
    queryFn: async (): Promise<ReviewFile | null> => {
      const urls = await fetchFileUrls([fileStoreId!], employeeTenantId!, accessToken!, user);
      const url = urls.fileStoreIds?.find((entry) => entry.id === fileStoreId)?.url;
      if (!url) {
        return null;
      }
      const headers = await fetchFileHeaders(url).catch(() => undefined);
      return toReviewFile(url, headers);
    },
  });
}
