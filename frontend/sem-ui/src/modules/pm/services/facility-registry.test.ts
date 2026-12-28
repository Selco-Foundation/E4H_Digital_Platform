import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient, PROJECT_MANAGER_ROLE } from "@/shared";
import { searchRegistryFacilities } from "./facility-registry";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("searchRegistryFacilities", () => {
  it("searches as the project manager and returns the response as sent", async () => {
    const data = { facilities: [{ facility_id: "F1" }], totalCount: 1 };
    post.mockResolvedValue({ data });
    const criteria = { tenantId: ["in.ka"], limit: 10, offset: 0, searchText: "PHC" };

    const result = await searchRegistryFacilities(criteria, "token");

    expect(post).toHaveBeenCalledWith(
      "/facility-service/v2/facility/_bulk-search",
      { RequestInfo: expect.anything(), Facility: criteria },
      { headers: { "x-acting-role": PROJECT_MANAGER_ROLE } },
    );
    expect(result).toBe(data);
  });
});
