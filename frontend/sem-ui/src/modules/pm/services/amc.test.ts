import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { searchAmcConfigurations } from "./amc";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("AMC services", () => {
  it("searches an AMC plan's configurations and returns the response as sent", async () => {
    const data = { AmcConfigurations: [{ id: "c1" }], TotalCount: 1 };
    post.mockResolvedValue({ data });

    const result = await searchAmcConfigurations(
      { tenantId: "in", amcPlanIds: ["amc1"] },
      { offset: 0, limit: 1 },
      "token",
    );

    expect(post).toHaveBeenCalledWith(
      "/asset-amc/v1/configuration/_search",
      { RequestInfo: expect.anything(), searchCriteria: { tenantId: "in", amcPlanIds: ["amc1"] } },
      { params: { tenantId: "in", offset: 0, limit: 1 } },
    );
    expect(result).toBe(data);
  });
});
