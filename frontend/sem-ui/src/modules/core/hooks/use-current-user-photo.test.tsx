import { searchCurrentUser, useAuthStore } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useCurrentUserPhoto } from "./use-current-user-photo";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  searchCurrentUser: vi.fn(),
}));

function renderPhoto() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderHook(() => useCurrentUserPhoto(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

describe("useCurrentUserPhoto", () => {
  beforeEach(() => {
    vi.mocked(searchCurrentUser).mockReset();
    useAuthStore.setState({ accessToken: "token", employeeTenantId: "in", user: { uuid: "u1" } as never });
  });

  it("gives the original image from the user's photo URLs", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ photo: "https://files/a.jpg,https://files/a_small.jpg" } as never);

    const { result } = renderPhoto();

    await waitFor(() => expect(result.current).toBe("https://files/a.jpg"));
    expect(searchCurrentUser).toHaveBeenCalledWith("u1", "in", "token", { uuid: "u1" });
  });

  it("doesn't look the user up while signed out", () => {
    useAuthStore.setState({ accessToken: null });

    const { result } = renderPhoto();

    expect(result.current).toBeUndefined();
    expect(searchCurrentUser).not.toHaveBeenCalled();
  });
});
