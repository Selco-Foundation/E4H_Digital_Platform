import { useMutation } from "@tanstack/react-query";
import { fetchInstallationReportFile } from "../services/installation-report";
import { isPdfFile, saveFile } from "../utils/installation-report-zip";
import { InstallationReportDownloadError } from "./use-download-installation-reports";

/** Saves one installation's completion report under its shown name, once it is known to be a PDF. */
export function useDownloadReviewReport() {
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
