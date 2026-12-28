import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/amc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/amc")>()),
  searchAmcConfigurations: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchAmcConfigurations } from "../services/amc";
import { useAmcConfigurationItem, useAmcConfigurations } from "./use-amc-configurations";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token",
    employeeTenantId: "in.ka",
    user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useAmcConfigurations", () => {
  it("searches every AMC configuration on the state tenant, a page at a time, as list rows", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({
      AmcConfigurations: [{ id: "c1", facility: { facility_name: "PHC Hosur" } }],
      TotalCount: 21,
    });

    const { result } = renderHook(() => useAmcConfigurations({ pageOffset: 20 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcConfigurations).toHaveBeenCalledWith(
      { tenantId: "in" },
      { limit: 10, offset: 20 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({
      configurations: [{ id: "c1", facilityName: "PHC Hosur" }],
      totalCount: 21,
    });
  });

  it("sends the search text when there is one", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({});

    const { result } = renderHook(() => useAmcConfigurations({ searchText: "Hosur" }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchAmcConfigurations).mock.calls[0][0]).toEqual({ tenantId: "in", searchText: "Hosur" });
  });

  it("counts nothing when the response has no rows", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({});

    const { result } = renderHook(() => useAmcConfigurations(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ configurations: [], totalCount: 0 });
  });

  it("doesn't search for a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    renderHook(() => useAmcConfigurations(), { wrapper });

    expect(searchAmcConfigurations).not.toHaveBeenCalled();
  });
});

describe("useAmcConfigurationItem", () => {
  it("finds one configuration by id as a list row", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({
      AmcConfigurations: [{ id: "c1", facility: { facility_name: "PHC Hosur" } }],
    });

    const { result } = renderHook(() => useAmcConfigurationItem("c1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcConfigurations).toHaveBeenCalledWith(
      { tenantId: "in", ids: ["c1"] },
      { limit: 1, offset: 0 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ id: "c1", facilityName: "PHC Hosur" });
  });

  it("is null when no configuration has that id", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValue({ AmcConfigurations: [] });

    const { result } = renderHook(() => useAmcConfigurationItem("missing"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
