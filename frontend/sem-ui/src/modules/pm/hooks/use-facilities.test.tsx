import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/facility-registry", () => ({ searchRegistryFacilities: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchRegistryFacilities } from "../services/facility-registry";
import { useFacilities } from "./use-facilities";

const initialAuth = useAuthStore.getState();
const noFilters = { state: [], district: [], block: [], facility: [] };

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

describe("useFacilities", () => {
  it("searches by the picked places and text, a page at a time, as list rows", async () => {
    vi.mocked(searchRegistryFacilities).mockResolvedValue({
      facilities: [{ facility_id: "F1", facility_name: "PHC Hosur", boundary: { state: "KA" } }],
      totalCount: 11,
    });

    const { result } = renderHook(
      () =>
        useFacilities({
          filters: { state: ["KA"], district: ["KA_BLR"], block: ["KA_BLR_ANK"], facility: ["F_ANK"] },
          searchText: "PHC",
          pageOffset: 10,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchRegistryFacilities).toHaveBeenCalledWith(
      {
        tenantId: ["in.ka"],
        limit: 10,
        offset: 10,
        state: ["KA"],
        district: ["KA_BLR"],
        block: ["KA_BLR_ANK"],
        boundaryCodes: ["F_ANK"],
        searchText: "PHC",
      },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({
      facilities: [{ id: "F1", facilityName: "PHC Hosur", state: "KA" }],
      totalCount: 11,
    });
  });

  it("sends no places or text while none is picked, leaving the area to the server", async () => {
    vi.mocked(searchRegistryFacilities).mockResolvedValue({});

    const { result } = renderHook(() => useFacilities({ filters: noFilters }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchRegistryFacilities).mock.calls[0][0]).toEqual({
      tenantId: ["in.ka"],
      limit: 10,
      offset: 0,
    });
    expect(result.current.data).toEqual({ facilities: [], totalCount: 0 });
  });

  it("doesn't search for a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    renderHook(() => useFacilities({ filters: noFilters }), { wrapper });

    expect(searchRegistryFacilities).not.toHaveBeenCalled();
  });
});
