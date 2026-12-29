import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import {
  createOrganisation,
  createOrgUser,
  deleteOrgUser,
  searchOrganisations,
  searchOrgUsers,
  updateOrganisation,
  updateOrgUser,
} from "./organisation";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, tenantId: () => "in", apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("searchOrganisations", () => {
  it("sends paging in the body, where this endpoint reads it", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });

    await searchOrganisations({ orgType: "VENDOR", searchText: "sun" }, { limit: 20, offset: 40 }, "token-1");

    expect(apiClient.post).toHaveBeenCalledWith(
      "/vendor/organisation/v1/_search",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1" }),
        SearchCriteria: { tenantId: "in", orgType: "VENDOR", searchText: "sun" },
        Pagination: { limit: 20, offset: 40 },
      },
      { params: { tenantId: "in" } },
    );
  });

  it("returns the raw response data unmodified", async () => {
    const raw = { organisations: [{ id: "o1" }], TotalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(searchOrganisations({}, {}, "token-1")).resolves.toBe(raw);
  });
});

describe.each([
  ["createOrganisation", createOrganisation, "_create"],
  ["updateOrganisation", updateOrganisation, "_update"],
] as const)("%s", (_name, save, endpoint) => {
  it("sends the one organisation and returns the raw response", async () => {
    const raw = { organisations: [{ id: "o1" }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });
    const organisation = { tenantId: "in", name: "Sun Works", isActive: true, orgAddress: [] as [] };

    await expect(save(organisation, "token-1")).resolves.toBe(raw);
    expect(apiClient.post).toHaveBeenCalledWith(`/vendor/organisation/v1/${endpoint}`, {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      organisations: [organisation],
    });
  });
});

describe("searchOrgUsers", () => {
  it("sends paging as query params, where this endpoint reads it", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({ data: {} });

    await searchOrgUsers({ organizationIds: ["o1"] }, { limit: 20, offset: 40 }, "token-1");

    expect(apiClient.post).toHaveBeenCalledWith(
      "/vendor/organisation/v1/user/_search",
      {
        RequestInfo: expect.objectContaining({ authToken: "token-1" }),
        OrgUser: { tenantId: "in", organizationIds: ["o1"] },
      },
      { params: { tenantId: "in", limit: 20, offset: 40 } },
    );
  });

  it("returns the raw response data unmodified", async () => {
    const raw = { OrgUsers: [{ id: "ou1" }], TotalCount: 1 };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(searchOrgUsers({}, {}, "token-1")).resolves.toBe(raw);
  });
});

describe("org user changes", () => {
  const user = { name: "Ravi" } as never;

  it.each([
    ["_create", () => createOrgUser({ organizationId: "o1", user }, "token-1"), { organizationId: "o1", user }],
    ["_update", () => updateOrgUser({ id: "ou1", organizationId: "o1", user }, "token-1"), { id: "ou1", organizationId: "o1", user }],
    [
      "_delete",
      () => deleteOrgUser({ id: "ou1", userId: "u1", organizationId: "o1" }, "token-1"),
      { id: "ou1", userId: "u1", organizationId: "o1" },
    ],
  ])("%s posts the body and returns the raw response", async (endpoint, call, body) => {
    const raw = { credentialsEmailSent: true };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(call()).resolves.toBe(raw);
    expect(apiClient.post).toHaveBeenCalledWith(`/vendor/organisation/v1/user/${endpoint}`, {
      RequestInfo: expect.objectContaining({ authToken: "token-1" }),
      ...body,
    });
  });
});
