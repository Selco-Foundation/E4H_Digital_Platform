import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchActivityAssignments } from "./installation-plan";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

describe("searchActivityAssignments", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the criteria as ActivityAssignment with tenant and paging as params", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });
    const criteria = { tenantId: "in", roles: ["R"], assignedTo: "u1", searchText: "INS" };

    await searchActivityAssignments(criteria, { limit: 20, offset: 40 }, "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/activity/v1/activities/assignment/_search",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1", userInfo: { uuid: "u1" } }),
        ActivityAssignment: criteria,
      },
      { params: { tenantId: "in", offset: 40, limit: 20 } },
    );
  });

  it("defaults to the first page of 10", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });

    await searchActivityAssignments({ tenantId: "in" }, {}, "token-1");

    expect(vi.mocked(apiClient.post).mock.calls[0][2]).toEqual({ params: { tenantId: "in", offset: 0, limit: 10 } });
  });

  it("returns the raw response data unmodified", async () => {
    const raw = { ActivityAssignment: [{ id: "a1" }], TotalCount: 1, ResponseInfo: { status: "ok" } };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(searchActivityAssignments({ tenantId: "in" }, {}, "token-1")).resolves.toBe(raw);
  });
});
