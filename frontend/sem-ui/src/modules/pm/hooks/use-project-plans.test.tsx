import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/plan", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/plan")>()),
  searchFieldPlans: vi.fn(),
  searchAssessmentPlans: vi.fn(),
  searchAmcPlans: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchAmcPlans, searchAssessmentPlans, searchFieldPlans } from "../services/plan";
import { useProjectPlans } from "./use-project-plans";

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

describe("useProjectPlans", () => {
  it("reads field plans on the state tenant", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({ FieldPlans: [{ id: "f1", name: "F" }], TotalCount: 11 });

    const { result } = renderHook(() => useProjectPlans("field", "p1", { pageOffset: 10 }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchFieldPlans).toHaveBeenCalledWith(
      { tenantId: "in", projectIds: ["p1"] },
      { limit: 10, offset: 10 },
      "token",
      expect.anything(),
    );
    expect(result.current.data).toMatchObject({ plans: [{ id: "f1", name: "F" }], totalCount: 11 });
  });

  it("reads assessment plans on the employee's tenant, counted from the pagination total", async () => {
    vi.mocked(searchAssessmentPlans).mockResolvedValue({ plans: [{ id: "a1" }], pagination: { total: 3 } });

    const { result } = renderHook(() => useProjectPlans("assessment", "p1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAssessmentPlans).toHaveBeenCalledWith(
      { tenantId: "in.ka", projectId: "p1" },
      { limit: 10, offset: 0 },
      "token",
      expect.anything(),
    );
    expect(result.current.data?.totalCount).toBe(3);
  });

  it("reads AMC plans on the employee's tenant", async () => {
    vi.mocked(searchAmcPlans).mockResolvedValue({ AmcPlans: [{ id: "m1" }], TotalCount: 1 });

    const { result } = renderHook(() => useProjectPlans("amc", "p1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcPlans).toHaveBeenCalledWith(
      { tenantId: "in.ka", projectIds: ["p1"] },
      { limit: 10, offset: 0 },
      "token",
      expect.anything(),
    );
  });

  it("waits for a project id", () => {
    renderHook(() => useProjectPlans("field", undefined), { wrapper });

    expect(searchFieldPlans).not.toHaveBeenCalled();
  });
});
