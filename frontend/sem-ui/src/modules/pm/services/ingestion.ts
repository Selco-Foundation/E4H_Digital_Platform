import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AxiosResponse } from "axios";

/**
 * The ingestion service answers with a file, and says what it found in the headers
 * (`content-disposition`, `x-error-count`), so these return the whole response rather than only
 * its body.
 */

/** The body of the facility template download besides RequestInfo. */
export interface FacilityTemplateRequest {
  boundary_data: unknown;
  project_id: string;
}

/** The facility data template for a project, pre-filled with its places. */
export async function downloadProjectFacilityTemplate(
  request: FacilityTemplateRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/template/facilityIngestionTemplateWithData",
    { RequestInfo: createRequestInfo(accessToken, user), ...request },
    { responseType: "blob" },
  );
}

/** A multipart body as the ingestion service reads it: the file, the project and RequestInfo. */
function facilityDataForm(file: Blob, projectId: string, accessToken: string, user?: AuthUser | null) {
  const form = new FormData();
  form.append("facility_file", file);
  form.append("project_id", projectId);
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return form;
}

// The ingestion service reads the token from `auth-token`, not from Authorization.
const multipartHeaders = (accessToken: string) => ({
  "Content-Type": "multipart/form-data",
  "auth-token": accessToken,
});

/** Checks a filled-in template. The answer is the same file with each failing row marked, and
 *  `x-error-count` says how many failed; a template the service can't read is a 400. */
export async function validateProjectFacilityData(
  file: Blob,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/facilitiesValidateData",
    facilityDataForm(file, projectId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}

/** Creates the facilities of a checked file and adds them to the project. */
export async function uploadProjectFacilityData(
  file: Blob,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/createFacilityAndUpdateProject",
    facilityDataForm(file, projectId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}
