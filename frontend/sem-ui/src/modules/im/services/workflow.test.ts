import { describe, expect, it, vi, beforeEach } from "vitest";
import { apiClient } from "@/shared";
import { searchWorkflowProcess } from "./workflow";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

describe("searchWorkflowProcess", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts with tenantId, businessIds, history and isStateLevelCall as params", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { ProcessInstances: [] } });

    await searchWorkflowProcess("tenant-1", "incident-1", "token-1");

    expect(apiClient.post).toHaveBeenCalledWith(
      "/egov-workflow-v2/egov-wf/process/_search",
      { RequestInfo: expect.objectContaining({ apiId: "Rainmaker", authToken: "token-1" }) },
      {
        params: {
          tenantId: "tenant-1",
          businessIds: "incident-1",
          history: true,
          isStateLevelCall: false,
        },
      },
    );
  });

  it("returns the raw response data unmodified", async () => {
    const responseData = { ProcessInstances: [{ action: "CREATE" }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });

    const result = await searchWorkflowProcess("tenant-1", "incident-1", "token-1");

    expect(result).toEqual(responseData);
    expect(result).toBe(responseData);
  });
});
