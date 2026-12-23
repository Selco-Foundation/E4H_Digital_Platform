import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/plan", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/plan")>()),
  searchFieldPlans: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchFieldPlans } from "../services/plan";
import { useFieldPlan, useFieldPlans } from "./use-field-plans";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token",
    employeeTenantId: "in.ka",
    user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useFieldPlans", () => {
  it("searches every field plan on the state tenant by name, a page at a time", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({ FieldPlans: [{ id: "f1", name: "F" }], TotalCount: 11 });

    const { result } = renderHook(() => useFieldPlans({ searchText: "Bihar", pageOffset: 10 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchFieldPlans).toHaveBeenCalledWith(
      { tenantId: "in", searchText: "Bihar" },
      { limit: 10, offset: 10 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ plans: [{ id: "f1", name: "F" }], totalCount: 11 });
  });

  it("sends no search text when the box is empty", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({ FieldPlans: [] });

    const { result } = renderHook(() => useFieldPlans(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchFieldPlans).mock.calls[0][0]).toEqual({ tenantId: "in" });
  });

  it("doesn't search for a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    renderHook(() => useFieldPlans(), { wrapper });

    expect(searchFieldPlans).not.toHaveBeenCalled();
  });
});

describe("useFieldPlan", () => {
  it("reads one field plan with its activities and area", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({
      FieldPlans: [
        {
          id: "f1",
          name: "F",
          activities: [{ code: "INS", name: "Installation" }],
          geographyDetails: { state: "BR", districts: ["D1"], blocks: ["B1"] },
        },
      ],
    });

    const { result } = renderHook(() => useFieldPlan("f1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchFieldPlans).toHaveBeenCalledWith({ tenantId: "in", ids: ["f1"] }, { limit: 1, offset: 0 }, "token", expect.anything());
    expect(result.current.data).toEqual({
      id: "f1",
      name: "F",
      activityCodes: ["INS"],
      stateCode: "BR",
      districtCodes: ["D1"],
      blockCodes: ["B1"],
    });
  });

  it("is null when the field plan isn't found", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({ FieldPlans: [] });

    const { result } = renderHook(() => useFieldPlan("f1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });
});
