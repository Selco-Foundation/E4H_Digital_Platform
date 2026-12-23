import { useDownloadInstallationReportsZip } from "@/shared";
import { searchProjectInstallationReports } from "../services/installation-report";

/** Every approved installation report of a project in one ZIP, or null when it has none. */
export function useDownloadProjectReports() {
  return useDownloadInstallationReportsZip((projectId, tenantId, accessToken, user) =>
    searchProjectInstallationReports(tenantId, projectId, accessToken, user),
  );
}
