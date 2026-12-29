import { apiClient, tenantId, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AxiosResponse } from "axios";
import type { FacilitySearchCriteria } from "../types/facility";
import { FACILITY_ADMIN } from "../utils/access";

/** ingestion-service takes form fields and answers with an Excel file, whose name and error count are in the headers. */
export type FileResponse = Pick<AxiosResponse<Blob>, "data" | "headers">;

async function postForm(
  path: string,
  fields: Record<string, string | Blob>,
  accessToken: string,
  user?: AuthUser | null,
  headers?: Record<string, string>,
): Promise<FileResponse> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.append(name, value);
  }
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));

  return apiClient.post<Blob>(`/ingestion-service${path}`, form, {
    headers: {
      "Content-Type": "multipart/form-data",
      "auth-token": accessToken,
      tenantId: tenantId(),
      ...headers,
    },
    responseType: "blob",
  });
}

/** Every facility matching `filters` that the user may see, not just one page. */
export function exportFacilities(
  filters: Omit<FacilitySearchCriteria, "tenantId" | "limit" | "offset">,
  accessToken: string,
  user?: AuthUser | null,
) {
  return postForm("/export/facilities", { filters: JSON.stringify(filters) }, accessToken, user, {
    "x-acting-role": FACILITY_ADMIN,
  });
}

export function downloadFacilityTemplate(boundaryCodes: string[], accessToken: string, user?: AuthUser | null) {
  return postForm("/template/facilityIngestion", { boundary_codes: JSON.stringify(boundaryCodes) }, accessToken, user);
}

export function validateFacilityFile(file: Blob, accessToken: string, user?: AuthUser | null) {
  return postForm("/ingest/addFacilitiesValidateData", { facility_file: file }, accessToken, user);
}

export function ingestFacilityFile(file: Blob, isOnmReady: boolean, accessToken: string, user?: AuthUser | null) {
  return postForm(
    "/ingest/facilities",
    { facility_file: file, are_facilities_onm_ready: String(isOnmReady) },
    accessToken,
    user,
  );
}
