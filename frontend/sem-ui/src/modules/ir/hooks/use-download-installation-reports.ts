import { useDownloadInstallationReportsZip } from "@/shared";
import { searchApprovedInstallationReports } from "../services/installation-report";

/** Every approved report of a field plan in one ZIP, or null when it has none. */
export function useDownloadInstallationReports() {
  return useDownloadInstallationReportsZip((fieldPlanId, tenantId, accessToken, user) =>
    searchApprovedInstallationReports(tenantId, fieldPlanId, accessToken, user),
  );
}
