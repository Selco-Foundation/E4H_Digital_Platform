import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn(), get: vi.fn() },
}));

import { apiClient } from "@/shared";
import {
  createActivityAssignments,
  deleteActivityAssignments,
  searchActivityAssignments,
  updateActivityAssignments,
} from "./activity";
import {
  createFieldPlan,
  searchFieldPlanSystemTypeCapacities,
  searchFieldPlanTemplates,
  searchIccTemplates,
  updateFieldPlan,
} from "./field-plan";
import { downloadFilestoreFile } from "./filestore";
import { searchOrganisations, searchOrganisationUsers } from "./vendor";

const post = vi.mocked(apiClient.post);
const get = vi.mocked(apiClient.get);

afterEach(() => {
  post.mockReset();
  get.mockReset();
});

const request = { FieldPlans: [{ projectId: "p1" }], apiOperation: "CREATE" as const };

describe("field plan services", () => {
  it.each([
    ["creates", createFieldPlan, "/field-planner/v1/field-plans/_create"],
    ["updates", updateFieldPlan, "/field-planner/v1/field-plans/_update"],
  ])("%s a field plan and returns the response as sent", async (_, call, url) => {
    const data = { FieldPlans: [{ id: "fp1" }] };
    post.mockResolvedValue({ data });

    const result = await call(request, "token");

    expect(post).toHaveBeenCalledWith(url, expect.objectContaining({ ...request, RequestInfo: expect.anything() }));
    expect(result).toBe(data);
  });

  it("searches the plan's systems by field plan id", async () => {
    const data = { systemTypeCapacities: [{ systemType: "A" }] };
    post.mockResolvedValue({ data });

    const result = await searchFieldPlanSystemTypeCapacities("fp1", "in", "token");

    expect(post).toHaveBeenCalledWith(
      "/field-planner/v1/field-plans/facility/system_type_capacity/_search",
      expect.objectContaining({ FieldPlanFacility: { fieldPlanId: ["fp1"] } }),
      { params: { tenantId: "in", limit: 1000, offset: 0, includeDeleted: false } },
    );
    expect(result).toBe(data);
  });

  it("searches the plan's saved ICC templates", async () => {
    const data = { FieldPlanTemplates: [] };
    post.mockResolvedValue({ data });

    const result = await searchFieldPlanTemplates("fp1", "in", "token");

    expect(post).toHaveBeenCalledWith(
      "/field-planner/v1/field-plan-templates/_search",
      expect.objectContaining({ FieldPlanTemplate: { fieldPlanId: ["fp1"], tenantId: "in" } }),
      { params: { tenantId: "in", limit: 1000, offset: 0 } },
    );
    expect(result).toBe(data);
  });

  it("searches blank ICC templates by system type", async () => {
    const data = { iccTemplates: [] };
    post.mockResolvedValue({ data });

    const result = await searchIccTemplates("SPV", "token");

    expect(post).toHaveBeenCalledWith(
      "/field-planner/v1/field-plans/icc-report/_search",
      expect.objectContaining({ systemType: "SPV", RequestInfo: expect.anything() }),
    );
    expect(result).toBe(data);
  });

  it("downloads a stored file as a blob", async () => {
    const blob = new Blob(["x"]);
    get.mockResolvedValue({ data: blob });

    const result = await downloadFilestoreFile("f1", "in");

    expect(get).toHaveBeenCalledWith("/filestore/v1/files/file", {
      params: { tenantId: "in", fileStoreId: "f1" },
      responseType: "blob",
    });
    expect(result).toBe(blob);
  });
});

describe("activity assignment services", () => {
  it("searches assignments by field plan", async () => {
    const data = { ActivityAssignment: [] };
    post.mockResolvedValue({ data });

    const result = await searchActivityAssignments({ tenantId: "in", fieldPlanIds: ["fp1"] }, "token");

    expect(post).toHaveBeenCalledWith(
      "/activity/v1/activities/assignment/_search",
      expect.objectContaining({ ActivityAssignment: { tenantId: "in", fieldPlanIds: ["fp1"] } }),
      { params: { tenantId: "in", limit: 1000, offset: 0 } },
    );
    expect(result).toBe(data);
  });

  it.each([
    ["assigns", createActivityAssignments, "/activity/v1/activities/_assign-activity"],
    ["updates", updateActivityAssignments, "/activity/v1/activities/assignment/_update"],
    ["unassigns", deleteActivityAssignments, "/activity/v1/activities/_unassign-activity"],
  ])("%s a list of assignments", async (_, call, url) => {
    const data = { ActivityAssignment: [{ id: "a1" }] };
    post.mockResolvedValue({ data });

    const result = await call([{ id: "a1" }], "token");

    expect(post).toHaveBeenCalledWith(url, expect.objectContaining({ ActivityAssignment: [{ id: "a1" }] }));
    expect(result).toBe(data);
  });
});

describe("vendor services", () => {
  it("searches organisations of the tenant", async () => {
    const data = { organisations: [] };
    post.mockResolvedValue({ data });

    const result = await searchOrganisations("in", "token");

    expect(post).toHaveBeenCalledWith(
      "/vendor/organisation/v1/_search",
      expect.objectContaining({ SearchCriteria: { tenantId: "in" } }),
      { params: { tenantId: "in", limit: 1000, offset: 0 } },
    );
    expect(result).toBe(data);
  });

  it("searches the users of given organisations", async () => {
    const data = { OrgUsers: [] };
    post.mockResolvedValue({ data });

    const result = await searchOrganisationUsers({ tenantId: "in", organizationIds: ["o1"] }, "token");

    expect(post).toHaveBeenCalledWith(
      "/vendor/organisation/v1/user/_search",
      expect.objectContaining({ OrgUser: { tenantId: "in", organizationIds: ["o1"] } }),
      { params: { tenantId: "in", limit: 1000, offset: 0 } },
    );
    expect(result).toBe(data);
  });
});
