import { searchMobileChangeRequests, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, searchMobileChangeRequests: vi.fn() };
});

import { useMobileChangeRequests } from "./use-mobile-change-requests";

const authedUser = { uuid: "u1", tenantId: "user-tenant", roles: [{ code: "COMPLAINANT" }] };
const initialAuthState = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.mocked(searchMobileChangeRequests).mockReset();
  useAuthStore.setState({ user: authedUser, accessToken: "token-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useMobileChangeRequests", () => {
  it("reads the user's own latest request under their own tenant", async () => {
    vi.mocked(searchMobileChangeRequests).mockResolvedValue({
      MobileChangeRequests: [{ id: "r1", status: "PENDING", newMobileNumber: "9123456789" }],
    });

    const { result } = renderHook(() => useMobileChangeRequests({ enabled: true }), { wrapper });

    await waitFor(() => expect(result.current.latest?.id).toBe("r1"));
    expect(result.current.latest?.isPending).toBe(true);
    expect(searchMobileChangeRequests).toHaveBeenCalledWith(
      { tenantId: "user-tenant", userUuid: "u1", limit: 1, offset: 0 },
      "token-1",
      authedUser,
    );
  });

  it("reports an error when the lookup fails", async () => {
    vi.mocked(searchMobileChangeRequests).mockRejectedValue(new Error("boom"));

    const { result } = renderHook(() => useMobileChangeRequests({ enabled: true }), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it("does not call the API when disabled", () => {
    renderHook(() => useMobileChangeRequests({ enabled: false }), { wrapper });

    expect(searchMobileChangeRequests).not.toHaveBeenCalled();
  });
});
