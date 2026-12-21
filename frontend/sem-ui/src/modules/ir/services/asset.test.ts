import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchAssets } from "./asset";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("searchAssets", () => {
  it("posts the criteria with tenant and paging as params and returns the raw array", async () => {
    const raw = [{ assetId: "a1" }];
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });
    const criteria = { tenantId: "in", activityFacilityID: "af1" };

    await expect(searchAssets(criteria, {}, "token-1", { uuid: "u1" })).resolves.toBe(raw);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/asset-registry/v1/asset/_search",
      { RequestInfo: expect.objectContaining({ authToken: "token-1" }), criteria },
      { params: { tenantId: "in", limit: 1000, offset: 0 } },
    );
  });
});
