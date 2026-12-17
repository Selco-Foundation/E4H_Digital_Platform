import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { InstallationReportSearchResponse } from "../types/activity-facility";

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

/**
 * One report's file. Filestore hands out a direct object-storage URL, not an API endpoint, so this
 * is a plain fetch without the API client's auth.
 */
export async function fetchInstallationReportFile(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Installation report download failed (${response.status})`);
  }
  return response.blob();
}
