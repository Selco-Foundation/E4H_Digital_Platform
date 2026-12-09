import { searchMobileChangeRequests, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, searchMobileChangeRequests: vi.fn() };
});

import { useMobileChangeQueue } from "./use-mobile-change-queue";

const crm = { uuid: "u1", tenantId: "user-tenant", roles: [{ code: "COMPLAINT_ASSESSOR" }] };
const initialAuthState = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.mocked(searchMobileChangeRequests).mockReset();
  useAuthStore.setState({ user: crm, accessToken: "token-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useMobileChangeQueue", () => {
  it("searches the page under the user's tenant and maps it to requests and a total", async () => {
    vi.mocked(searchMobileChangeRequests).mockResolvedValue({
      MobileChangeRequests: [{ id: "r1", status: "PENDING", userName: "Ravi" }],
      totalCount: 7,
    });

    const { result } = renderHook(
      () => useMobileChangeQueue({ status: ["PENDING"], limit: 10, offset: 0 }, { enabled: true }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(searchMobileChangeRequests).toHaveBeenCalledWith(
      { tenantId: "user-tenant", status: ["PENDING"], limit: 10, offset: 0 },
      "token-1",
      crm,
    );
    expect(result.current.data?.totalCount).toBe(7);
    expect(result.current.data?.requests[0]).toMatchObject({ id: "r1", userName: "Ravi", isPending: true });
  });

  it("does not search when disabled", () => {
    renderHook(() => useMobileChangeQueue({ limit: 10, offset: 0 }, { enabled: false }), { wrapper });

    expect(searchMobileChangeRequests).not.toHaveBeenCalled();
  });

  it("reports a failed search", async () => {
    vi.mocked(searchMobileChangeRequests).mockRejectedValue(new Error("boom"));

    const { result } = renderHook(() => useMobileChangeQueue({ limit: 10, offset: 0 }, { enabled: true }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
