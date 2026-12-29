import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchActivities } from "../services/activity";
import { reportDocuments, toActivitySummary, toAuditTrail, type ReportDocument } from "../utils/activity-report";
import type { Asset } from "../utils/assets";
import { loadFiles, type StoredFile } from "./load-files";

export type ReportFile = ReportDocument & StoredFile;

/** One activity: what it was, its review history, and the files of its latest report. Null when there is none. */
export function useActivityReport(activityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-activity-report", activityId],
    enabled: Boolean(accessToken && activityId),
    queryFn: async () => {
      const data = await searchActivities({ ids: [activityId] }, { limit: 1, offset: 0 }, accessToken!, user);
      const record = data.facility?.[0];
      if (!record) {
        return null;
      }
      const documents = reportDocuments(record.workflow);
      const files = await loadFiles(
        documents.map((document) => document.fileStoreId),
        accessToken!,
        user,
      );
      return {
        summary: toActivitySummary(record.activityFacility),
        auditTrail: toAuditTrail(record.workflow, record.transactions),
        files: documents.flatMap((document): ReportFile[] => {
          const file = files.get(document.fileStoreId);
          return file ? [{ ...document, ...file }] : [];
        }),
      };
    },
  });
}

/** The photos of the given assets, by file store id. */
export function useAssetPhotos(assets: Asset[] | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const ids = (assets ?? []).flatMap((asset) => asset.photoIds);

  return useQuery({
    queryKey: ["fa-asset-photos", ids],
    enabled: Boolean(accessToken) && ids.length > 0,
    queryFn: () => loadFiles(ids, accessToken!, user),
  });
}
