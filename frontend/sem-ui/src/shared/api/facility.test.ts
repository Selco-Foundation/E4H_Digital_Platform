import { describe, expect, it, vi, beforeEach } from "vitest";
import { apiClient } from "./client";
import { searchFacilities } from "./facility";

vi.mock("./client", () => ({
  apiClient: { post: vi.fn(), get: vi.fn() },
}));

const criteria = { tenantId: ["tenant-1"], block: ["B1"], limit: 50, offset: 0 };

describe("searchFacilities", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset().mockResolvedValue({ data: {} });
  });

  it("posts the criteria and names the acting roles in the x-acting-role header", async () => {
    const user = { uuid: "u1" };

    await searchFacilities(criteria, ["COMPLAINT_ASSESSOR", "COMPLAINANT"], "token-1", user);

    expect(apiClient.post).toHaveBeenCalledWith(
      "/facility-service/v2/facility/_bulk-search",
      { RequestInfo: expect.objectContaining({ authToken: "token-1", userInfo: user }), Facility: criteria },
      { headers: { "x-acting-role": "COMPLAINT_ASSESSOR,COMPLAINANT" } },
    );
  });

  it("sends no header without acting roles", async () => {
    await searchFacilities(criteria, [], "token-1");

    expect(vi.mocked(apiClient.post).mock.calls[0][2]).toBeUndefined();
  });

  it("returns the response unmodified", async () => {
    const data = { facilities: [{ boundaryCode: "B1" }], totalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data });

    expect(await searchFacilities(criteria, [], "token-1")).toBe(data);
  });
});
