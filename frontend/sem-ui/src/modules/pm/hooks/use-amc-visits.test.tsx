import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/amc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/amc")>()),
  searchAmcVisits: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchAmcVisits } from "../services/amc";
import { useAmcVisits } from "./use-amc-visits";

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

describe("useAmcVisits", () => {
  it("searches the facility's visits by the picked statuses and text, a page at a time, as list rows", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({
      ScheduledVisits: [{ id: "v1", status: "SCHEDULED", facility: { facility_name: "PHC Hosur" } }],
      TotalCount: 11,
    });

    const { result } = renderHook(
      () => useAmcVisits({ configurationId: "c1", statuses: ["SCHEDULED"], searchText: "PHC", pageOffset: 10 }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcVisits).toHaveBeenCalledWith(
      {
        tenantId: "in",
        amcConfigurationIds: ["c1"],
        statuses: ["SCHEDULED", "PENDING_OTP_APPROVAL", "REJECTED"],
        searchText: "PHC",
      },
      { limit: 10, offset: 10 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ visits: [{ id: "v1", facilityName: "PHC Hosur" }], totalCount: 11 });
  });

  it("sends no search text when the box is empty", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({});

    const { result } = renderHook(() => useAmcVisits({ configurationId: "c1", statuses: ["APPROVED"] }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchAmcVisits).mock.calls[0][0]).toEqual({
      tenantId: "in",
      amcConfigurationIds: ["c1"],
      statuses: ["APPROVED"],
    });
    expect(result.current.data).toEqual({ visits: [], totalCount: 0 });
  });

  it("sends no statuses when none is picked, so every visit comes back", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({});

    const { result } = renderHook(() => useAmcVisits({ configurationId: "c1", statuses: [] }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchAmcVisits).mock.calls[0][0]).toEqual({ tenantId: "in", amcConfigurationIds: ["c1"] });
  });

  it("doesn't search without a configuration", () => {
    renderHook(() => useAmcVisits({ configurationId: undefined, statuses: ["APPROVED"] }), { wrapper });

    expect(searchAmcVisits).not.toHaveBeenCalled();
  });
});
