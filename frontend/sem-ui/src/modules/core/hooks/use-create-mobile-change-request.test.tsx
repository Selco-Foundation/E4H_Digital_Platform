import { createMobileChangeRequest, tenantId, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, createMobileChangeRequest: vi.fn() };
});

import { useCreateMobileChangeRequest } from "./use-create-mobile-change-request";

const authedUser = { uuid: "u1", tenantId: "user-tenant", roles: [{ code: "COMPLAINANT" }] };
const initialAuthState = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.mocked(createMobileChangeRequest).mockReset();
  useAuthStore.setState({ user: authedUser, accessToken: "token-1", employeeTenantId: "tenant-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useCreateMobileChangeRequest", () => {
  it("raises the request under the user's own tenant with the session's token and user", async () => {
    const raw = { MobileChangeRequests: [{ id: "r1" }] };
    vi.mocked(createMobileChangeRequest).mockResolvedValue(raw);
    const { result } = renderHook(() => useCreateMobileChangeRequest(), { wrapper });

    expect(result.current.canSubmit).toBe(true);
    result.current.mutate("9123456789");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(createMobileChangeRequest).toHaveBeenCalledWith(
      { tenantId: "user-tenant", newMobileNumber: "9123456789" },
      "token-1",
      authedUser,
    );
    expect(result.current.data).toBe(raw);
  });

  it("falls back to the state-level tenant when the user has none, like micro-ui", async () => {
    vi.mocked(createMobileChangeRequest).mockResolvedValue({});
    useAuthStore.setState({ user: { uuid: "u1" } });
    const { result } = renderHook(() => useCreateMobileChangeRequest(), { wrapper });

    result.current.mutate("9123456789");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(createMobileChangeRequest).toHaveBeenCalledWith(
      { tenantId: tenantId(), newMobileNumber: "9123456789" },
      "token-1",
      { uuid: "u1" },
    );
  });

  it("reports canSubmit false without an access token", () => {
    useAuthStore.setState({ accessToken: null });
    const { result } = renderHook(() => useCreateMobileChangeRequest(), { wrapper });

    expect(result.current.canSubmit).toBe(false);
  });
});
