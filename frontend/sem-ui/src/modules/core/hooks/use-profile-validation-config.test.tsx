import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, fetchMdmsMasters: vi.fn(), tenantId: () => "in" };
});

import { fetchMdmsMasters, useAuthStore } from "@/shared";
import { DEFAULT_PROFILE_VALIDATION_CONFIG } from "../utils/profile-validation";
import { useProfileValidationConfig } from "./use-profile-validation-config";

const initialAuthState = useAuthStore.getState();
const authedUser = { uuid: "u1", userName: "jdoe", roles: [] };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.mocked(fetchMdmsMasters).mockReset();
  useAuthStore.setState({ user: authedUser, accessToken: "token-1" });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("useProfileValidationConfig", () => {
  it("reads the rules from commonUiConfig.UserProfileValidationConfig", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      UserProfileValidationConfig: [{ name: "^[a-z]+$", password: "/^x{3}$/" }],
    });

    const { result } = renderHook(() => useProfileValidationConfig(), { wrapper });

    await waitFor(() => expect(result.current.password.source).toBe("^x{3}$"));
    expect(result.current.name.source).toBe("^[a-z]+$");
    expect(result.current.mobileNumber).toBe(DEFAULT_PROFILE_VALIDATION_CONFIG.mobileNumber);
    expect(fetchMdmsMasters).toHaveBeenCalledWith(
      "in",
      "commonUiConfig",
      ["UserProfileValidationConfig"],
      "token-1",
      authedUser,
    );
  });

  it("returns micro-ui's default until MDMS answers, and without a session", () => {
    useAuthStore.setState({ accessToken: null });

    const { result } = renderHook(() => useProfileValidationConfig(), { wrapper });

    expect(result.current).toBe(DEFAULT_PROFILE_VALIDATION_CONFIG);
    expect(fetchMdmsMasters).not.toHaveBeenCalled();
  });
});
