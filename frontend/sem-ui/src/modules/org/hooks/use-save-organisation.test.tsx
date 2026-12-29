import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { createOrganisation, searchOrganisations, updateOrganisation } from "../services/organisation";
import { toOrganisationFormValues } from "../utils/organisation-form";
import { useSaveOrganisation } from "./use-save-organisation";

vi.mock("../services/organisation", () => ({
  createOrganisation: vi.fn(),
  searchOrganisations: vi.fn(),
  updateOrganisation: vi.fn(),
}));
vi.mock("../constants/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../constants/config")>()),
  ORG_SAVE_REFRESH_DELAY_MS: 0,
}));

const initialAuth = useAuthStore.getState();
const queryClient = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
const values = { ...toOrganisationFormValues(), name: "Sun Works" };

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", user: { uuid: "u1", roles: [{ code: "ORG_ADMIN" }] } });
  vi.mocked(createOrganisation).mockReset().mockResolvedValue({});
  vi.mocked(updateOrganisation).mockReset().mockResolvedValue({});
  vi.mocked(searchOrganisations).mockReset();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useSaveOrganisation", () => {
  it("creates when there is no id, then refreshes the lists, details and users", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useSaveOrganisation("VENDOR"), { wrapper });
    result.current.mutate(values);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(createOrganisation).mock.calls[0][0]).toEqual(
      expect.objectContaining({ name: "Sun Works", orgType: "VENDOR" }),
    );
    expect(updateOrganisation).not.toHaveBeenCalled();
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
      ["org-organisations"],
      ["org-organisation-details"],
      ["org-users"],
    ]);
  });

  it("updates on top of the record as it is stored now, leaving an ORG_ADMIN's status alone", async () => {
    vi.mocked(searchOrganisations).mockResolvedValue({ organisations: [{ id: "o1", code: "ORG-1", orgStatus: "SUSPENDED" }] });
    const { result } = renderHook(() => useSaveOrganisation("PLATFORM", "o1"), { wrapper });
    result.current.mutate(values);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(updateOrganisation).mock.calls[0][0]).toEqual(
      expect.objectContaining({ id: "o1", code: "ORG-1", name: "Sun Works", orgStatus: "SUSPENDED" }),
    );
  });

  it("fails without saving when the organisation is gone", async () => {
    vi.mocked(searchOrganisations).mockResolvedValue({ organisations: [] });
    const { result } = renderHook(() => useSaveOrganisation("PLATFORM", "o1"), { wrapper });
    result.current.mutate(values);

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(updateOrganisation).not.toHaveBeenCalled();
  });
});
