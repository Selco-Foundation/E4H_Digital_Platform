import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { fetchAssessmentFacility, searchActivities, searchAmcVisits, searchAssets } from "./activity";
import { createFacility, searchFacilities, updateFacility, updateFacilityVendors } from "./facility";
import { exportFacilities, ingestFacilityFile, validateFacilityFile } from "./ingestion";
import { searchActiveVendors, searchOwnEmployee } from "./lookups";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, tenantId: () => "in", apiClient: { post: vi.fn(), get: vi.fn() } };
});

const RequestInfo = expect.objectContaining({ authToken: "token-1" });
const page = { limit: 10, offset: 20 };

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset().mockResolvedValue({ data: {} });
});

describe("facility-service", () => {
  it("searches as a Facility Admin", async () => {
    await searchFacilities({ tenantId: ["in"] }, "token-1");
    expect(apiClient.post).toHaveBeenCalledWith(
      "/facility-service/v2/facility/_bulk-search",
      { RequestInfo, Facility: { tenantId: ["in"] } },
      { headers: { "x-acting-role": "FACILITY_ADMIN" } },
    );
  });

  it("creates in a list and updates one record", async () => {
    await createFacility({ facility_name: "A" } as never, "token-1");
    await updateFacility({ facility_id: "F1" } as never, "token-1");
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
      ["/facility-service/v2/facility/create", { RequestInfo, facilities: [{ facility_name: "A" }] }],
      ["/facility-service/v2/facility/update", { RequestInfo, FacilityUpdate: { facility_id: "F1" } }],
    ]);
  });

  it("replaces a facility's vendors with the full list", async () => {
    await updateFacilityVendors({ tenantId: "in", facilityId: "F1", organisationCodes: [] }, "token-1");
    expect(apiClient.post).toHaveBeenCalledWith("/facility-service/v2/facility/vendor-organisations/_update", {
      RequestInfo,
      tenantId: "in",
      facilityId: "F1",
      organisationCodes: [],
    });
  });
});

describe("the activity, asset, AMC and assessment searches", () => {
  it("page in the query and send the criteria under their own names", async () => {
    await searchActivities({ facilityIds: ["F1"] }, page, "token-1");
    await searchAssets({ facilityID: "F1" }, page, "token-1");
    await searchAmcVisits({ amcConfigurationIds: ["C1"] }, page, "token-1");
    const params = { params: { tenantId: "in", ...page } };
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
      [
        "/activity/v1/activities/_search",
        { RequestInfo, ActivityFacility: { tenantId: "in", facilityIds: ["F1"] } },
        params,
      ],
      ["/asset-registry/v1/asset/_search", { RequestInfo, criteria: { tenantId: "in", facilityID: "F1" } }, params],
      [
        "/asset-amc/v1/visit/_search",
        { RequestInfo, searchCriteria: { tenantId: "in", amcConfigurationIds: ["C1"] } },
        params,
      ],
    ]);
  });

  it("reads one assessment by its plan facility id", async () => {
    await fetchAssessmentFacility("PF1", "token-1");
    expect(apiClient.post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/facility/_detail", {
      RequestInfo,
      tenantId: "in",
      planFacilityId: "PF1",
    });
  });
});

describe("lookups", () => {
  it("reads the user's own jurisdictions from HRMS v2 and pages active vendors in the body", async () => {
    await searchOwnEmployee("fa1", "token-1");
    await searchActiveVendors({ limit: 100, offset: 0 }, "token-1");
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
      ["/egov-hrms/v2/employees/_search", { RequestInfo }, { params: { tenantId: "in", codes: "fa1", isActive: true } }],
      [
        "/vendor/organisation/v1/_search",
        {
          RequestInfo,
          SearchCriteria: { tenantId: "in", orgType: "VENDOR", orgStatus: "ACTIVE" },
          Pagination: { limit: 100, offset: 0 },
        },
        { params: { tenantId: "in" } },
      ],
    ]);
  });
});

describe("ingestion-service", () => {
  const lastCall = () => {
    const [path, form, config] = vi.mocked(apiClient.post).mock.calls[0];
    return { path, form: form as FormData, config };
  };

  it("exports with the filters as a form field, as a Facility Admin", async () => {
    await exportFacilities({ state: ["S1"] }, "token-1");
    const { path, form, config } = lastCall();
    expect(path).toBe("/ingestion-service/export/facilities");
    expect(form.get("filters")).toBe('{"state":["S1"]}');
    expect(form.get("request_info")).toContain("token-1");
    expect(config).toEqual({
      headers: expect.objectContaining({ "auth-token": "token-1", tenantId: "in", "x-acting-role": "FACILITY_ADMIN" }),
      responseType: "blob",
    });
  });

  it("sends the file to be checked, and the O&M answer with the file to be added", async () => {
    await validateFacilityFile(new Blob(["x"]), "token-1");
    expect(lastCall().path).toBe("/ingestion-service/ingest/addFacilitiesValidateData");
    expect(lastCall().form.get("facility_file")).toBeInstanceOf(Blob);

    vi.mocked(apiClient.post).mockClear();
    await ingestFacilityFile(new Blob(["x"]), true, "token-1");
    expect(lastCall().path).toBe("/ingestion-service/ingest/facilities");
    expect(lastCall().form.get("are_facilities_onm_ready")).toBe("true");
  });
});
