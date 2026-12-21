import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import {
  bulkUpdateActivityFacilitiesWorkflow,
  searchActivityFacilities,
  updateActivityFacilityWorkflow,
} from "./activity-facility";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("searchActivityFacilities", () => {
  it("posts the criteria as ActivityFacility with tenant and paging as params", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });
    const criteria = { tenantId: "in", assignedRoles: ["R"], fieldPlanIds: ["fp1"], statuses: ["S"] };

    await searchActivityFacilities(criteria, { limit: 10, offset: 20 }, "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/activity/v1/activities/_search",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1", userInfo: { uuid: "u1" } }),
        ActivityFacility: criteria,
      },
      { params: { tenantId: "in", offset: 20, limit: 10 } },
    );
  });

  it("returns the raw response data unmodified", async () => {
    const raw = { facility: [{ activityFacility: { id: "af1" } }], TotalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(searchActivityFacilities({ tenantId: "in" }, {}, "token-1")).resolves.toBe(raw);
  });
});

describe("bulkUpdateActivityFacilitiesWorkflow", () => {
  it("posts the body beside RequestInfo and returns the status with the raw data", async () => {
    const raw = { failedProjectIDs: ["af2"] };
    vi.mocked(apiClient.post).mockResolvedValue({ status: 207, data: raw });
    const body = {
      workflow: { action: "APPROVE", comments: "Approved by QC" },
      isAllSelected: false,
      activityFacilityIds: ["af1", "af2"],
    };

    const result = await bulkUpdateActivityFacilitiesWorkflow(body, "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith("/activity/v1/activities/bulk/workflow/update", {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      ...body,
    });
    expect(result).toEqual({ status: 207, data: raw });
    expect(result.data).toBe(raw);
  });
});

describe("updateActivityFacilityWorkflow", () => {
  it("posts the decision beside RequestInfo and returns the raw data", async () => {
    const raw = { ok: true };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });
    const body = {
      activityFacilityId: "af1",
      workflow: { action: "APPROVE", comment: "Approved by Installation Reviewer", documents: [] },
      transactions: [{ comments: [] }],
    };

    await expect(updateActivityFacilityWorkflow(body, "token-1", { uuid: "u1" })).resolves.toBe(raw);
    expect(apiClient.post).toHaveBeenCalledWith("/activity/v1/activities/workflow/update", {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      ...body,
    });
  });
});
