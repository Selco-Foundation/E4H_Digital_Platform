import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { createOrgUser, deleteOrgUser, updateOrgUser } from "../services/organisation";
import { useDeleteOrgUser, useSaveOrgUser } from "./use-org-user-mutations";

vi.mock("../services/organisation", () => ({ createOrgUser: vi.fn(), updateOrgUser: vi.fn(), deleteOrgUser: vi.fn() }));
vi.mock("../constants/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../constants/config")>()),
  ORG_SAVE_REFRESH_DELAY_MS: 0,
}));

const initialAuth = useAuthStore.getState();
const caller = { uuid: "u1" };
const queryClient = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const user = {
  name: "Ravi",
  userName: "ravi",
  mobileNumber: "9876543210",
  emailId: "ravi@example.org",
  tenantId: "in",
  roles: [],
  jurisdiction: [],
};

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: caller });
  vi.mocked(createOrgUser).mockReset().mockResolvedValue({ credentialsEmailSent: true });
  vi.mocked(updateOrgUser).mockReset().mockResolvedValue({});
  vi.mocked(deleteOrgUser).mockReset().mockResolvedValue({});
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useSaveOrgUser", () => {
  it("creates without a link id, then refreshes the users", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useSaveOrgUser("o1"), { wrapper });
    result.current.mutate({ user });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(createOrgUser).toHaveBeenCalledWith({ organizationId: "o1", user }, "token-1", caller);
    expect(updateOrgUser).not.toHaveBeenCalled();
    expect(result.current.data).toEqual({ credentialsEmailSent: true });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["org-users"] });
  });

  it("updates the linked user when there is one", async () => {
    const { result } = renderHook(() => useSaveOrgUser("o1"), { wrapper });
    result.current.mutate({ orgUserId: "ou1", user });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(updateOrgUser).toHaveBeenCalledWith({ id: "ou1", organizationId: "o1", user }, "token-1", caller);
    expect(createOrgUser).not.toHaveBeenCalled();
  });
});

describe("useDeleteOrgUser", () => {
  it("deletes by link id and uuid, then refreshes the users", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useDeleteOrgUser("o1"), { wrapper });
    result.current.mutate({ orgUserId: "ou1", userId: "u2" });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(deleteOrgUser).toHaveBeenCalledWith({ id: "ou1", userId: "u2", organizationId: "o1" }, "token-1", caller);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["org-users"] });
  });
});
