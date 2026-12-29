import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, searchFacilities: vi.fn() };
});

import { searchFacilities, useAuthStore } from "@/shared";
import { useFacilityFilterOptions } from "./use-facility-filter-options";

function renderOptions(searchText = "", enabled = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(
    () => useFacilityFilterOptions({ boundaryCriteria: { block: ["B1"] }, searchText, enabled }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    },
  );
}

beforeEach(() => {
  vi.mocked(searchFacilities).mockReset();
  useAuthStore.setState({
    accessToken: "token-1",
    employeeTenantId: "ka",
    user: { roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINT_ASSESSOR" }] },
  });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null, user: null });
});

describe("useFacilityFilterOptions", () => {
  it("loads a page at a time, as the caller's IM roles", async () => {
    vi.mocked(searchFacilities)
      .mockResolvedValueOnce({ facilities: [{ boundaryCode: "F1", facility_name: "One" }], totalCount: 2 })
      .mockResolvedValueOnce({ facilities: [{ boundaryCode: "F2" }], totalCount: 2 });
    const { result } = renderOptions("sub");

    await waitFor(() => expect(result.current.hasMore).toBe(true));
    expect(searchFacilities).toHaveBeenLastCalledWith(
      expect.objectContaining({ block: ["B1"], searchText: "sub", isOnmReady: true, sortBy: "facilityName", sortOrder: "asc", offset: 0, limit: 50 }),
      ["COMPLAINT_ASSESSOR"],
      "token-1",
      expect.anything(),
    );
    act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.options.map((option) => option.value)).toEqual(["F1", "F2"]));
    expect(vi.mocked(searchFacilities).mock.calls[1][0].offset).toBe(1);
    expect(result.current.hasMore).toBe(false);
  });

  it("does not search until the Facility list is open", () => {
    renderOptions("", false);

    expect(searchFacilities).not.toHaveBeenCalled();
  });
});
