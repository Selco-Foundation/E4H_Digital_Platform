import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { submitIncident, updateIncident } from "./incident";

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

describe("updateIncident", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the ticket and workflow to the update endpoint and returns the raw response", async () => {
    const responseData = { IncidentWrappers: [{ incident: { incidentId: "KA-1" } }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });
    const body = { incident: { tenantId: "ka" }, workflow: { action: "REOPEN" } };

    const result = await updateIncident(body, "ka", "token-1", { uuid: "u1" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/im-services/v2/request/_update",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1" }),
        incident: { tenantId: "ka" },
        workflow: { action: "REOPEN" },
      },
      { params: { tenantId: "ka" } },
    );
    expect(result).toBe(responseData);
  });

  it("lets a failed update throw, for the caller to report", async () => {
    vi.mocked(apiClient.post).mockRejectedValue(new Error("boom"));
    await expect(updateIncident({}, "ka", "token-1", null)).rejects.toThrow("boom");
  });
});
