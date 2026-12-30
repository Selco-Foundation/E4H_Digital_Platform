import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { bulkUpdateActivityFacilitiesWorkflow, updateActivityFacilityWorkflow } from "./activity-facility";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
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
