import { approveMobileChangeRequest, rejectMobileChangeRequest, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, approveMobileChangeRequest: vi.fn(), rejectMobileChangeRequest: vi.fn() };
});

import { useMobileChangeDecision } from "./use-mobile-change-decision";
import { MOBILE_CHANGE_QUEUE_KEY } from "./use-mobile-change-queue";

const crm = { uuid: "u1", tenantId: "user-tenant", roles: [{ code: "COMPLAINT_ASSESSOR" }] };
const initialAuthState = useAuthStore.getState();
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.mocked(approveMobileChangeRequest).mockReset();
  vi.mocked(rejectMobileChangeRequest).mockReset();
  useAuthStore.setState({ user: crm, accessToken: "token-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useMobileChangeDecision", () => {
  it("approves under the user's tenant and refetches the queue", async () => {
    vi.mocked(approveMobileChangeRequest).mockResolvedValue({ MobileChangeRequests: [] });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useMobileChangeDecision(), { wrapper });

    result.current.mutate({ decision: "APPROVE", id: "r1", comment: "ok" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(approveMobileChangeRequest).toHaveBeenCalledWith(
      { id: "r1", comment: "ok", tenantId: "user-tenant" },
      "token-1",
      crm,
    );
    expect(rejectMobileChangeRequest).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [MOBILE_CHANGE_QUEUE_KEY] });
  });

  it("rejects, and refetches the queue when the call fails too", async () => {
    vi.mocked(rejectMobileChangeRequest).mockRejectedValue(new Error("NOT_PENDING"));
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useMobileChangeDecision(), { wrapper });

    result.current.mutate({ decision: "REJECT", id: "r1", comment: "wrong number" });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(rejectMobileChangeRequest).toHaveBeenCalledWith(
      { id: "r1", comment: "wrong number", tenantId: "user-tenant" },
      "token-1",
      crm,
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: [MOBILE_CHANGE_QUEUE_KEY] });
  });
});
