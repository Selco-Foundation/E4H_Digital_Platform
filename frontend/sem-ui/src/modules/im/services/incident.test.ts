import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { submitIncident } from "./incident";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

describe("submitIncident", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the payload to the create endpoint and returns the raw response", async () => {
    const responseData = { IncidentWrappers: [{ incident: { incidentId: "KA-1" } }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });
    const payload = { incident: { tenantId: "ka" }, workflow: { action: "APPLY" } };

    const result = await submitIncident(payload, "ka", "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/im-services/v2/request/_create",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1" }),
        incident: { tenantId: "ka" },
        workflow: { action: "APPLY" },
      },
      { params: { tenantId: "ka" } },
    );
    expect(result).toBe(responseData);
  });

  it("lets a failed create throw, for the caller to report", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new Error("boom"));
    await expect(submitIncident({}, "ka", "token-1", null)).rejects.toThrow("boom");
  });
});
