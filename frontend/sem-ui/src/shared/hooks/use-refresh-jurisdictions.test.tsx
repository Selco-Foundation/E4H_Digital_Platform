import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../stores/auth-store";
import { useJurisdictionStore } from "../stores/jurisdiction-store";
import { useRefreshJurisdictions } from "./use-refresh-jurisdictions";

vi.mock("../api/hrms", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/hrms")>();
  return { ...actual, searchHrmsEmployees: vi.fn() };
});

import { searchHrmsEmployees } from "../api/hrms";

function renderRefresh() {
  const queryClient = new QueryClient();
  return renderHook(() => useRefreshJurisdictions(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}

const stored = { district: ["OLD"] };

beforeEach(() => {
  vi.mocked(searchHrmsEmployees).mockReset();
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", userName: "EMP1" } });
  useJurisdictionStore.setState({ boundaries: stored });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, user: null });
  useJurisdictionStore.setState({ boundaries: null, hrmsUser: null });
});

describe("useRefreshJurisdictions", () => {
  it("stores the jurisdictions HRMS returns now", async () => {
    const hrmsUser = { jurisdictions: [{ boundaryType: "District", boundary: "NEW" }] };
    vi.mocked(searchHrmsEmployees).mockResolvedValue([hrmsUser]);

    renderRefresh();

    await waitFor(() => expect(useJurisdictionStore.getState().boundaries).toEqual({ district: ["NEW"] }));
    expect(useJurisdictionStore.getState().hrmsUser).toEqual(hrmsUser);
  });

  it("keeps the stored jurisdictions when the read fails", async () => {
    vi.mocked(searchHrmsEmployees).mockRejectedValue(new Error("down"));

    renderRefresh();

    await waitFor(() => expect(searchHrmsEmployees).toHaveBeenCalled());
    expect(useJurisdictionStore.getState().boundaries).toEqual(stored);
  });

  it("does not read when signed out", () => {
    useAuthStore.setState({ accessToken: null });

    renderRefresh();

    expect(searchHrmsEmployees).not.toHaveBeenCalled();
  });
});
