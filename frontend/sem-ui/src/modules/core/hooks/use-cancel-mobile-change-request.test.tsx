import { cancelMobileChangeRequest, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, cancelMobileChangeRequest: vi.fn() };
});

import { MOBILE_CHANGE_REQUESTS_KEY } from "./use-mobile-change-requests";
import { useCancelMobileChangeRequest } from "./use-cancel-mobile-change-request";

const authedUser = { uuid: "u1", tenantId: "user-tenant", roles: [{ code: "COMPLAINANT" }] };
const initialAuthState = useAuthStore.getState();
let client: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  vi.mocked(cancelMobileChangeRequest).mockReset();
  useAuthStore.setState({ user: authedUser, accessToken: "token-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useCancelMobileChangeRequest", () => {
  it("cancels the request under the user's tenant and refetches the requests", async () => {
    vi.mocked(cancelMobileChangeRequest).mockResolvedValue({ MobileChangeRequests: [] });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCancelMobileChangeRequest(), { wrapper });

    result.current.mutate("r1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cancelMobileChangeRequest).toHaveBeenCalledWith(
      { id: "r1", tenantId: "user-tenant" },
      "token-1",
      authedUser,
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [MOBILE_CHANGE_REQUESTS_KEY] });
  });

  it("refetches the requests when the cancel fails too", async () => {
    vi.mocked(cancelMobileChangeRequest).mockRejectedValue(new Error("NOT_PENDING"));
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCancelMobileChangeRequest(), { wrapper });

    result.current.mutate("r1");

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [MOBILE_CHANGE_REQUESTS_KEY] });
  });
});
