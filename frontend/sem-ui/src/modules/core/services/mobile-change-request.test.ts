import { apiClient } from "@/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMobileChangeRequest } from "./mobile-change-request";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("createMobileChangeRequest", () => {
  it("posts the new number and tenant to _create and returns the response verbatim", async () => {
    const raw = { MobileChangeRequests: [{ id: "r1", status: "PENDING" }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });
    const user = { uuid: "u1" };

    const result = await createMobileChangeRequest(
      { tenantId: "tenant-1", newMobileNumber: "9123456789" },
      "token-1",
      user,
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      "/facility-service/v2/facility/mobile-change-request/_create",
      {
        RequestInfo: { apiId: "Rainmaker", authToken: "token-1", userInfo: user },
        MobileChangeRequest: { tenantId: "tenant-1", newMobileNumber: "9123456789" },
      },
    );
    expect(result).toBe(raw);
  });
});
