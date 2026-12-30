import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchActivityFacilities } from "./activity-facility";
import { apiClient } from "./client";

vi.mock("./client", () => ({
  apiClient: { post: vi.fn(), get: vi.fn() },
}));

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
