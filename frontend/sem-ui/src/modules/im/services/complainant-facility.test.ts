import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchComplainantFacilities } from "./complainant-facility";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

describe("searchComplainantFacilities", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("asks for O&M-ready facilities acting as COMPLAINANT, and returns the raw response", async () => {
    const responseData = { facilities: [{ boundaryCode: "FAC_1" }], totalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });

    const result = await searchComplainantFacilities("ka", "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/facility-service/v2/facility/_bulk-search",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1" }),
        Facility: { tenantId: ["ka"], isOnmReady: true, sendNonPaginatedResponse: true },
      },
      { headers: { "x-acting-role": "COMPLAINANT" } },
    );
    expect(result).toBe(responseData);
  });
});
