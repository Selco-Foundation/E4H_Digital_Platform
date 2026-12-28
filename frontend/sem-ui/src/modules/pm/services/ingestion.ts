import { apiClient, tenantId, useAuthStore, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { AxiosResponse } from "axios";
import type { AmcVendorUsers } from "../types/amc-plan";
import type { AssessmentFacilityFilterQuery } from "../types/assessment-details";
import type { IccReportItem } from "../types/field-plan";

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

// The ingestion service reads the token from `auth-token`, not from Authorization. A multipart
// body has no RequestInfo the gateway can read, so its access check takes the tenant from a
// `tenantId` header instead and refuses the call (401) without it. The value matches the
// X-Tenant-Id that apiClient sends.
const multipartHeaders = (accessToken: string) => ({
  "Content-Type": "multipart/form-data",
  "auth-token": accessToken,
  tenantId: useAuthStore.getState().employeeTenantId ?? tenantId(),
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

/** The body of the field plan's facility template download besides RequestInfo. */
export interface FieldPlanFacilityTemplateRequest extends FacilityTemplateRequest {
  fieldplan_id: string;
}

/** The facility template for a field plan: the project's facilities in the plan's places. */
export async function downloadFieldPlanFacilityTemplate(
  request: FieldPlanFacilityTemplateRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/template/fieldplanFacilityIngestionTemplate",
    { RequestInfo: createRequestInfo(accessToken, user), ...request },
    { responseType: "blob" },
  );
}

function fieldPlanFacilityForm(file: Blob, fieldPlanId: string, accessToken: string, user?: AuthUser | null) {
  const form = new FormData();
  form.append("facility_file", file);
  form.append("fieldplan_id", fieldPlanId);
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return form;
}

/** Checks a field plan's filled-in facility template, as {@link validateProjectFacilityData} does. */
export async function validateFieldPlanFacilityData(
  file: Blob,
  fieldPlanId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/fieldPlanfacilitiesValidateData",
    fieldPlanFacilityForm(file, fieldPlanId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}

/** Adds the facilities of a checked file to the field plan. */
export async function uploadFieldPlanFacilityData(
  file: Blob,
  fieldPlanId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/createFieldPlanFacility",
    fieldPlanFacilityForm(file, fieldPlanId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}

/** The body of the assessment plan's facility template download besides RequestInfo. */
export interface AssessmentFacilityTemplateRequest {
  boundary_data: unknown;
  projectId: string;
  planId: string;
  tenantId: string;
}

/** The facility template for an assessment plan: the project's facilities in the plan's places. */
export async function downloadAssessmentFacilityTemplate(
  request: AssessmentFacilityTemplateRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/template/assessmentPlanIncludeTemplate",
    { RequestInfo: createRequestInfo(accessToken, user), ...request },
    { responseType: "blob" },
  );
}

function assessmentFacilityForm(
  file: Blob,
  planId: string,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
) {
  const form = new FormData();
  form.append("include_file", file);
  form.append("plan_id", planId);
  form.append("project_id", projectId);
  form.append("tenant_id", "in");
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return form;
}

/** Checks an assessment plan's filled-in facility template, as {@link validateProjectFacilityData} does. */
export async function validateAssessmentFacilityData(
  file: Blob,
  planId: string,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/assessmentPlanIncludeValidateData",
    assessmentFacilityForm(file, planId, projectId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}

/** Includes the facilities of a checked file in the assessment plan. */
export async function applyAssessmentFacilityData(
  file: Blob,
  planId: string,
  projectId: string,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/assessmentPlanIncludeApply",
    assessmentFacilityForm(file, planId, projectId, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}

/** The body of the AMC facility template download besides RequestInfo. */
export interface AmcFacilityTemplateRequest extends FacilityTemplateRequest {
  user_info_list: AmcVendorUsers[];
}

/** The AMC facility template: the project's facilities in the AMC's places. */
export async function downloadAmcFacilityTemplate(
  request: AmcFacilityTemplateRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/template/amcConfigurationTemplate",
    { RequestInfo: createRequestInfo(accessToken, user), ...request },
    { responseType: "blob" },
  );
}

/** Checks a filled-in AMC template, and that every assigned user carries the same PO number. */
export async function validateAmcFacilityData(
  file: Blob,
  projectId: string,
  userInfoList: AmcVendorUsers[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  const form = new FormData();
  form.append("amc_file", file);
  form.append("project_id", projectId);
  form.append("user_info_list", JSON.stringify(userInfoList));
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return apiClient.post<Blob>("/ingestion-service/ingest/amcConfigurationValidateData", form, {
    headers: multipartHeaders(accessToken),
    responseType: "blob",
  });
}

/** The body of the AMC ingestion besides the file and RequestInfo. */
export interface AmcIngestRequest {
  projectId: string;
  /** An existing AMC plan to add the facilities to; without it a new plan is made. */
  amcPlanId?: string;
  userInfoList: AmcVendorUsers[];
  geographyDetails: { state: string; districts: string[]; blocks: string[] };
}

/** Creates the AMC of every facility in a checked file. */
export async function uploadAmcFacilityData(
  file: Blob,
  request: AmcIngestRequest,
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  const form = new FormData();
  form.append("amc_file", file);
  form.append("project_id", request.projectId);
  if (request.amcPlanId) form.append("amc_plan_id", request.amcPlanId);
  form.append("user_info_list", JSON.stringify(request.userInfoList));
  form.append("geography_details", JSON.stringify(request.geographyDetails));
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return apiClient.post<Blob>("/ingestion-service/ingest/amcConfigurationBulkIngest", form, {
    headers: multipartHeaders(accessToken),
    responseType: "blob",
  });
}

/** An assessment plan's facilities as a spreadsheet, narrowed by the same filters as its list. */
export async function exportAssessmentPlanFacilities(
  request: { planId: string; filters: AssessmentFacilityFilterQuery },
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/template/assessmentPlanFacilityExport",
    { RequestInfo: createRequestInfo(accessToken, user), ...request },
    { responseType: "blob" },
  );
}

function iccReportForm(items: IccReportItem[], files: Blob[], accessToken: string, user?: AuthUser | null) {
  const form = new FormData();
  form.append("items", JSON.stringify(items));
  for (const file of files) form.append("icc_files", file);
  form.append("request_info", JSON.stringify(createRequestInfo(accessToken, user)));
  return form;
}

/**
 * Stores filled-in ICC templates, `items[i]` describing `files[i]`. A file that fails the checks
 * comes back marked, with `x-error-count` set, and nothing is stored; otherwise the body is the
 * stored templates as JSON.
 */
export async function uploadIccReports(
  items: IccReportItem[],
  files: Blob[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>("/ingestion-service/ingest/icc-reports", iccReportForm(items, files, accessToken, user), {
    headers: multipartHeaders(accessToken),
    responseType: "blob",
  });
}

/** Replaces saved ICC templates (each item carries its template's id), as {@link uploadIccReports}. */
export async function updateIccReports(
  items: IccReportItem[],
  files: Blob[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<AxiosResponse<Blob>> {
  return apiClient.post<Blob>(
    "/ingestion-service/ingest/icc-reports/_update",
    iccReportForm(items, files, accessToken, user),
    { headers: multipartHeaders(accessToken), responseType: "blob" },
  );
}
