import { useMutation } from "@tanstack/react-query";
import { fetchFileUrls } from "../api/filestore";
import { fetchInstallationReportFile } from "../api/installation-report-file";
import { useAuthStore, type AuthUser } from "../stores/auth-store";
import type { InstallationReportSearchResponse } from "../types/installation-report";
import {
  createInstallationReportZip,
  isPdfFile,
  saveFile,
  type InstallationReportFile,
} from "../utils/installation-report-zip";

/** Thrown when a report can't be read; the page shows its own message rather than this text. */
export class InstallationReportDownloadError extends Error {}

/** The module's own approved-report search for one plan or project. */
export type InstallationReportSearch = (
  id: string,
  tenantId: string,
  accessToken: string,
  user?: AuthUser | null,
) => Promise<InstallationReportSearchResponse>;

/**
 * Every approved report `searchReports` finds for an id, in one ZIP, or null when there is none.
 * Built only on an explicit download, one report at a time so large lists don't fetch every PDF at
 * once.
 */
export function useDownloadInstallationReportsZip(searchReports: InstallationReportSearch) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  return useMutation({
    mutationFn: async (id: string): Promise<Blob | null> => {
      const response = await searchReports(id, employeeTenantId!, accessToken!, user);
      const reports = response.InstallationReportDocuments;
      if (!Array.isArray(reports)) {
        throw new InstallationReportDownloadError("No report list in the response");
      }
      if (!reports.length) {
        return null;
      }

      const files: InstallationReportFile[] = [];
      for (const report of reports) {
        if (!report.filestoreId || !report.facilityName || !report.projectName) {
          throw new InstallationReportDownloadError("A report is missing its file or names");
        }
        const urls = await fetchFileUrls([report.filestoreId], employeeTenantId!, accessToken!, user);
        const url = urls.fileStoreIds?.find((entry) => entry.id === report.filestoreId)?.url;
        if (!url) {
          throw new InstallationReportDownloadError("A report has no file URL");
        }
        const data = await fetchInstallationReportFile(url);
        if (!(await isPdfFile(data))) {
          throw new InstallationReportDownloadError("A report is not a PDF");
        }
        files.push({
          facilityName: report.facilityName,
          projectName: report.projectName,
          data: new Blob([data], { type: "application/pdf" }),
        });
      }

      return createInstallationReportZip(files);
    },
  });
}

/** Saves one installation's completion report under its shown name, once it is known to be a PDF. */
export function useDownloadInstallationReport() {
  return useMutation({
    mutationFn: async ({ url, filename }: { url: string; filename: string }) => {
      const data = await fetchInstallationReportFile(url);
      if (!(await isPdfFile(data))) {
        throw new InstallationReportDownloadError("The report is not a PDF");
      }
      saveFile(new Blob([data], { type: "application/pdf" }), filename);
    },
  });
}
