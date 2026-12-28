import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient, useAuthStore } from "@/shared";
import {
  applyAssessmentFacilityData,
  downloadAmcFacilityTemplate,
  downloadAssessmentFacilityTemplate,
  downloadFieldPlanFacilityTemplate,
  downloadProjectFacilityTemplate,
  exportAssessmentPlanFacilities,
  updateIccReports,
  uploadAmcFacilityData,
  uploadFieldPlanFacilityData,
  uploadIccReports,
  uploadProjectFacilityData,
  validateAmcFacilityData,
  validateAssessmentFacilityData,
  validateFieldPlanFacilityData,
  validateProjectFacilityData,
} from "./ingestion";

const post = vi.mocked(apiClient.post);
const initialAuthState = useAuthStore.getState();

afterEach(() => {
  post.mockReset();
  useAuthStore.setState(initialAuthState, true);
});

describe("ingestion services", () => {
  it("asks for the facility template as a file and returns the whole response", async () => {
    const response = { data: new Blob(["x"]), headers: { "content-disposition": "attachment" } };
    post.mockResolvedValue(response);

    const result = await downloadProjectFacilityTemplate({ boundary_data: { boundaryCode: "India" }, project_id: "p1" }, "token");

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/facilityIngestionTemplateWithData",
      expect.objectContaining({ boundary_data: { boundaryCode: "India" }, project_id: "p1", RequestInfo: expect.anything() }),
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  it.each([
    ["checks", validateProjectFacilityData, "/ingestion-service/ingest/facilitiesValidateData"],
    ["uploads", uploadProjectFacilityData, "/ingestion-service/ingest/createFacilityAndUpdateProject"],
  ])("%s facility data as multipart, with the token in auth-token", async (_, call, url) => {
    const response = { data: new Blob(["y"]), headers: {} };
    post.mockResolvedValue(response);
    const file = new File(["rows"], "facilities.xlsx");

    const result = await call(file, "p1", "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(calledUrl).toBe(url);
    expect(body.get("facility_file")).toBeInstanceOf(Blob);
    expect(body.get("project_id")).toBe("p1");
    expect(JSON.parse(body.get("request_info") as string)).toEqual(expect.any(Object));
    expect(config).toEqual({
      headers: { "Content-Type": "multipart/form-data", "auth-token": "token", tenantId: "in" },
      responseType: "blob",
    });
    expect(result).toBe(response);
  });

  it("asks for a field plan's facility template with the plan's id", async () => {
    const response = { data: new Blob(["x"]), headers: {} };
    post.mockResolvedValue(response);

    const result = await downloadFieldPlanFacilityTemplate(
      { boundary_data: { boundaryCode: "India" }, project_id: "p1", fieldplan_id: "fp1" },
      "token",
    );

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/fieldplanFacilityIngestionTemplate",
      expect.objectContaining({ project_id: "p1", fieldplan_id: "fp1", RequestInfo: expect.anything() }),
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  it.each([
    ["checks", validateFieldPlanFacilityData, "/ingestion-service/ingest/fieldPlanfacilitiesValidateData"],
    ["uploads", uploadFieldPlanFacilityData, "/ingestion-service/ingest/createFieldPlanFacility"],
  ])("%s a field plan's facility data as multipart", async (_, call, url) => {
    const response = { data: new Blob(["y"]), headers: {} };
    post.mockResolvedValue(response);

    const result = await call(new File(["rows"], "facilities.xlsx"), "fp1", "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(calledUrl).toBe(url);
    expect(body.get("facility_file")).toBeInstanceOf(Blob);
    expect(body.get("fieldplan_id")).toBe("fp1");
    expect(config.headers["auth-token"]).toBe("token");
    expect(result).toBe(response);
  });

  it("asks for an assessment plan's facility template and returns the whole response", async () => {
    const response = { data: new Blob(["x"]), headers: {} };
    post.mockResolvedValue(response);
    const request = { boundary_data: { boundaryCode: "India" }, projectId: "p1", planId: "ap1", tenantId: "in" };

    const result = await downloadAssessmentFacilityTemplate(request, "token");

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/assessmentPlanIncludeTemplate",
      expect.objectContaining({ ...request, RequestInfo: expect.anything() }),
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  it("exports an assessment plan's facilities with the list's filters as a file", async () => {
    const response = { data: new Blob(["x"]), headers: {} };
    post.mockResolvedValue(response);
    const request = { planId: "ap1", filters: { districts: ["D1"] } };

    const result = await exportAssessmentPlanFacilities(request, "token");

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/assessmentPlanFacilityExport",
      { RequestInfo: expect.anything(), ...request },
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  it("asks for the AMC facility template with its users and returns the whole response", async () => {
    const response = { data: new Blob(["x"]), headers: {} };
    post.mockResolvedValue(response);
    const request = { boundary_data: { boundaryCode: "India" }, project_id: "p1", user_info_list: [] };

    const result = await downloadAmcFacilityTemplate(request, "token");

    expect(post).toHaveBeenCalledWith(
      "/ingestion-service/template/amcConfigurationTemplate",
      { RequestInfo: expect.anything(), ...request },
      { responseType: "blob" },
    );
    expect(result).toBe(response);
  });

  const amcUsers = [{ vendorId: "o1", vendor: "Org One", activityCode: "AMC", users: [] }];

  it("checks an AMC template with its users as multipart", async () => {
    const response = { data: new Blob(["y"]), headers: {} };
    post.mockResolvedValue(response);

    const result = await validateAmcFacilityData(new File(["rows"], "amc.xlsx"), "p1", amcUsers, "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(calledUrl).toBe("/ingestion-service/ingest/amcConfigurationValidateData");
    expect(body.get("amc_file")).toBeInstanceOf(Blob);
    expect(body.get("project_id")).toBe("p1");
    expect(JSON.parse(body.get("user_info_list") as string)).toEqual(amcUsers);
    expect(JSON.parse(body.get("request_info") as string)).toEqual(expect.any(Object));
    expect(config.headers).toEqual({ "Content-Type": "multipart/form-data", "auth-token": "token", tenantId: "in" });
    expect(result).toBe(response);
  });

  it("creates the AMC of a checked file, naming the plan only when adding to one", async () => {
    post.mockResolvedValue({ data: new Blob(["z"]), headers: {} });
    const request = {
      projectId: "p1",
      userInfoList: amcUsers,
      geographyDetails: { state: "KA", districts: ["D1"], blocks: ["B1"] },
    };

    await uploadAmcFacilityData(new Blob(["rows"]), request, "token");
    await uploadAmcFacilityData(new Blob(["rows"]), { ...request, amcPlanId: "amc1" }, "token");

    const [calledUrl, newPlan] = post.mock.calls[0] as [string, FormData];
    expect(calledUrl).toBe("/ingestion-service/ingest/amcConfigurationBulkIngest");
    expect(newPlan.get("amc_file")).toBeInstanceOf(Blob);
    expect(newPlan.get("project_id")).toBe("p1");
    expect(newPlan.has("amc_plan_id")).toBe(false);
    expect(JSON.parse(newPlan.get("user_info_list") as string)).toEqual(amcUsers);
    expect(JSON.parse(newPlan.get("geography_details") as string)).toEqual(request.geographyDetails);
    expect((post.mock.calls[1][1] as FormData).get("amc_plan_id")).toBe("amc1");
  });

  it.each([
    ["checks", validateAssessmentFacilityData, "/ingestion-service/ingest/assessmentPlanIncludeValidateData"],
    ["includes", applyAssessmentFacilityData, "/ingestion-service/ingest/assessmentPlanIncludeApply"],
  ])("%s an assessment plan's facility data as multipart", async (_, call, url) => {
    const response = { data: new Blob(["y"]), headers: {} };
    post.mockResolvedValue(response);

    const result = await call(new File(["rows"], "facilities.xlsx"), "ap1", "p1", "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(calledUrl).toBe(url);
    expect(body.get("include_file")).toBeInstanceOf(Blob);
    expect(body.get("plan_id")).toBe("ap1");
    expect(body.get("project_id")).toBe("p1");
    expect(body.get("tenant_id")).toBe("in");
    expect(JSON.parse(body.get("request_info") as string)).toEqual(expect.any(Object));
    expect(config.headers).toEqual({ "Content-Type": "multipart/form-data", "auth-token": "token", tenantId: "in" });
    expect(result).toBe(response);
  });

  it("sends the signed-in employee's tenant in the tenantId header the gateway checks", async () => {
    useAuthStore.setState({ employeeTenantId: "in.district" });
    post.mockResolvedValue({ data: new Blob(["y"]), headers: {} });

    await validateFieldPlanFacilityData(new File(["rows"], "facilities.xlsx"), "fp1", "token");

    const [, , config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string> }];
    expect(config.headers.tenantId).toBe("in.district");
  });

  it.each([
    ["stores", uploadIccReports, "/ingestion-service/ingest/icc-reports"],
    ["replaces", updateIccReports, "/ingestion-service/ingest/icc-reports/_update"],
  ])("%s ICC templates, items paired with files", async (_, call, url) => {
    const response = { data: new Blob(["z"]), headers: {} };
    post.mockResolvedValue(response);
    const item = {
      id: "",
      systemType: "SPV",
      totalSystemCapacity: "3",
      rectificationSite: false,
      fieldPlanId: "fp1",
      tenantId: "in",
    };

    const result = await call([item], [new File(["icc"], "icc.xlsx")], "token");

    const [calledUrl, body, config] = post.mock.calls[0] as [string, FormData, { headers: Record<string, string>; responseType: string }];
    expect(calledUrl).toBe(url);
    expect(JSON.parse(body.get("items") as string)).toEqual([item]);
    expect(body.getAll("icc_files")).toHaveLength(1);
    expect(config).toEqual({
      headers: { "Content-Type": "multipart/form-data", "auth-token": "token", tenantId: "in" },
      responseType: "blob",
    });
    expect(result).toBe(response);
  });
});
