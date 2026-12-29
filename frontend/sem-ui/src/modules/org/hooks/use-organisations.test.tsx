import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { searchOrganisations, searchOrgUsers } from "../services/organisation";
import { useOrgUsers } from "./use-org-users";
import { useOrganisationDetails, useOrganisations, useOwnOrganisationId } from "./use-organisations";

vi.mock("../services/organisation", () => ({ searchOrganisations: vi.fn(), searchOrgUsers: vi.fn() }));

const initialAuth = useAuthStore.getState();
const platformAdmin = { uuid: "u1", roles: [{ code: "ORG_PLATFORM_ADMIN" }] };
const vendorAdmin = { uuid: "u2", roles: [{ code: "VENDOR_ADMIN" }] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: platformAdmin });
  vi.mocked(searchOrganisations).mockReset().mockResolvedValue({ organisations: [{ id: "o1", name: "Selco" }], TotalCount: 12 });
  vi.mocked(searchOrgUsers).mockReset().mockResolvedValue({ OrgUsers: [{ id: "ou1", organizationId: "o9" }], TotalCount: 3 });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useOrganisations", () => {
  it("searches one page of the type and maps the rows", async () => {
    const { result } = renderHook(
      () => useOrganisations({ orgType: "VENDOR", searchText: "sel", pageOffset: 10, pageSize: 10 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(searchOrganisations).toHaveBeenCalledWith(
      { orgType: "VENDOR", searchText: "sel" },
      { limit: 10, offset: 10 },
      "token-1",
      platformAdmin,
    );
    expect(result.current.data?.totalCount).toBe(12);
    expect(result.current.data?.organisations[0]).toEqual(expect.objectContaining({ id: "o1", name: "Selco" }));
  });

  it("narrows to a status when one is picked", async () => {
    renderHook(() => useOrganisations({ orgType: "VENDOR", searchText: "", status: "SUSPENDED" }), { wrapper });
    await waitFor(() => expect(searchOrganisations).toHaveBeenCalled());
    expect(vi.mocked(searchOrganisations).mock.calls[0][0]).toEqual({ orgType: "VENDOR", orgStatus: "SUSPENDED" });
  });

  it("doesn't search for an admin who has no organisation list", () => {
    useAuthStore.setState({ user: vendorAdmin });
    renderHook(() => useOrganisations({ orgType: "VENDOR" }), { wrapper });
    expect(searchOrganisations).not.toHaveBeenCalled();
  });
});

describe("useOrganisationDetails", () => {
  it("gives null when nothing matches the id", async () => {
    vi.mocked(searchOrganisations).mockResolvedValue({ organisations: [] });
    const { result } = renderHook(() => useOrganisationDetails("missing"), { wrapper });
    await waitFor(() => expect(result.current.data).toBeNull());
  });
});

describe("useOwnOrganisationId", () => {
  it("finds the signed-in admin's organisation by their uuid", async () => {
    useAuthStore.setState({ user: vendorAdmin });
    const { result } = renderHook(() => useOwnOrganisationId(), { wrapper });

    await waitFor(() => expect(result.current.data).toBe("o9"));
    expect(searchOrgUsers).toHaveBeenCalledWith({ userIds: ["u2"] }, { limit: 1 }, "token-1", vendorAdmin);
  });
});

describe("useOrgUsers", () => {
  it("asks the server for one page of the organisation's users", async () => {
    const { result } = renderHook(() => useOrgUsers("o1", { pageOffset: 20, pageSize: 20 }), { wrapper });

    await waitFor(() => expect(result.current.data?.totalCount).toBe(3));
    expect(searchOrgUsers).toHaveBeenCalledWith({ organizationIds: ["o1"] }, { limit: 20, offset: 20 }, "token-1", platformAdmin);
  });

  it("narrows by name and role codes", async () => {
    renderHook(() => useOrgUsers("o1", { name: "ravi", roleCodes: ["INSTALLER"] }), { wrapper });
    await waitFor(() => expect(searchOrgUsers).toHaveBeenCalled());
    expect(vi.mocked(searchOrgUsers).mock.calls[0][0]).toEqual({
      organizationIds: ["o1"],
      name: "ravi",
      roles: ["INSTALLER"],
    });
  });

  it("waits for an organisation id", () => {
    renderHook(() => useOrgUsers(""), { wrapper });
    expect(searchOrgUsers).not.toHaveBeenCalled();
  });
});
