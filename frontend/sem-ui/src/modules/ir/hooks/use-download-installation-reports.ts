import { fetchFileUrls, useAuthStore } from "@/shared";
import { useMutation } from "@tanstack/react-query";
import { fetchInstallationReportFile, searchApprovedInstallationReports } from "../services/installation-report";
import {
  createInstallationReportZip,
  isPdfFile,
  type InstallationReportFile,
} from "../utils/installation-report-zip";

/** Thrown when a report can't be read; the page shows its own message rather than this text. */
export class InstallationReportDownloadError extends Error {}

/**
 * Every approved report of a field plan in one ZIP, or null when it has none. Built only on an
 * explicit download, one report at a time so large plans don't fetch every PDF at once.
 */
export function useDownloadInstallationReports() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  return useMutation({
    mutationFn: async (fieldPlanId: string): Promise<Blob | null> => {
      const response = await searchApprovedInstallationReports(employeeTenantId!, fieldPlanId, accessToken!, user);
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
