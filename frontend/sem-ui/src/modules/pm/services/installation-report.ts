import { apiClient, type AuthUser, type InstallationReportSearchResponse } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

/** The approved installation reports of every field plan in a project. */
export async function searchProjectInstallationReports(
  tenantId: string,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<InstallationReportSearchResponse> {
  const { data } = await apiClient.post<InstallationReportSearchResponse>(
    "/activity/v1/activities/installation-report/project/_search",
    { RequestInfo: createRequestInfo(accessToken, user) },
    { params: { tenantId, projectId } },
  );

  return data;
}
