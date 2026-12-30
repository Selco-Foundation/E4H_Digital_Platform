import { useQueries } from "@tanstack/react-query";
import { fetchFileHeaders } from "../api/file-details";
import { fetchFileUrls } from "../api/filestore";
import { useAuthStore } from "../stores/auth-store";
import type { FacilityReviewDetail, SectionDocuments } from "../types/facility-review";
import {
  groupSectionDocuments,
  isMediaDocument,
  sectionDocuments,
  type LoadedDocument,
} from "../utils/activity-review/review-documents";

export interface SectionDocumentsState {
  data?: SectionDocuments;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/**
 * The submitted documents of each opened review section, loaded the first time it is opened. A
 * file whose name and size can't be read is still listed.
 */
export function useSectionDocuments(
  detail: FacilityReviewDetail | null | undefined,
  openedSections: string[],
): Record<string, SectionDocumentsState> {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const results = useQueries({
    queries: openedSections.map((section) => ({
      queryKey: ["facility-review-documents", employeeTenantId, detail?.facility.id, detail?.latestAction, section],
      enabled: Boolean(accessToken && employeeTenantId && detail),
      queryFn: async (): Promise<SectionDocuments> => {
        const documents = sectionDocuments(detail!.latestAction, detail!.workflowDocuments, section);
        const ids = documents.map((document) => document.fileStoreId!);
        const urls = await fetchFileUrls([...new Set(ids)], employeeTenantId!, accessToken!, user);
        const urlById = new Map((urls.fileStoreIds ?? []).map((entry) => [entry.id, entry.url]));

        const loaded: LoadedDocument[] = [];
        for (const document of documents) {
          const url = urlById.get(document.fileStoreId);
          if (!url) continue;
          const headers = isMediaDocument(document.documentType)
            ? undefined
            : await fetchFileHeaders(url).catch(() => undefined);
          loaded.push({ documentType: document.documentType ?? "", url, headers });
        }

        return groupSectionDocuments(loaded);
      },
    })),
  });

  return Object.fromEntries(
    openedSections.map((section, index) => {
      const result = results[index];
      return [
        section,
        {
          data: result.data,
          isLoading: result.isLoading,
          isError: result.isError,
          refetch: () => void result.refetch(),
        },
      ];
    }),
  );
}
