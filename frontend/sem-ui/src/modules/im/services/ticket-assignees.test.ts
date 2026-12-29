import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchTicketAssignees } from "./ticket-assignees";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

describe("searchTicketAssignees", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("searches active employees in the facility on the ticket's tenant and returns the raw response", async () => {
    const responseData = { Employees: [{ user: { uuid: "v1", userName: "vendor1" } }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: responseData });

    const result = await searchTicketAssignees(
      { tenantId: "ka.bidar", roles: "VENDOR,TECH_POC", boundaryCodes: "FAC_1" },
      "token-1",
      { uuid: "u1" },
    );

    expect(apiClient.post).toHaveBeenCalledWith(
      "/egov-hrms/employees/_search",
      { RequestInfo: expect.objectContaining({ authToken: "token-1" }) },
      {
        params: {
          tenantId: "ka.bidar",
          roles: "VENDOR,TECH_POC",
          boundaryCodes: "FAC_1",
          isActive: true,
          searchOnlyInBoundary: true,
        },
      },
    );
    expect(result).toBe(responseData);
  });
});
