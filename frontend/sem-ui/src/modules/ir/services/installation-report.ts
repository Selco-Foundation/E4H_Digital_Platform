import { apiClient, type AuthUser, type InstallationReportSearchResponse } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

/** The approved installation reports of one field plan. */
export async function searchApprovedInstallationReports(
  tenantId: string,
  fieldPlanId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<InstallationReportSearchResponse> {
  const { data } = await apiClient.post<InstallationReportSearchResponse>(
    "/activity/v1/activities/installation-report/fieldplan/_search",
    { RequestInfo: createRequestInfo(accessToken, user) },
    { params: { tenantId, fieldPlanId } },
  );

  return data;
}
