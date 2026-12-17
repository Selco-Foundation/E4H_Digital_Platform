import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { searchActivityAssignments } from "../services/installation-plan";
import { IR_REVIEWER_ROLE } from "../utils/access";
import { useInstallationPlans } from "./use-installation-plans";

vi.mock("../services/installation-plan", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/installation-plan")>()),
  searchActivityAssignments: vi.fn(),
}));

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.mocked(searchActivityAssignments).mockReset();
  vi.mocked(searchActivityAssignments).mockResolvedValue({
    ActivityAssignment: [{ id: "a1", fieldPlan: { name: "Plan 1" } }],
    TotalCount: 7,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useInstallationPlans", () => {
  it("searches the reviewer's own assignments and maps them to plan rows", async () => {
    const { result } = renderHook(() => useInstallationPlans({ searchText: "Plan", pageOffset: 10, pageSize: 20 }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(searchActivityAssignments).toHaveBeenCalledWith(
      { tenantId: "in", roles: [IR_REVIEWER_ROLE], assignedTo: "u1", searchText: "Plan" },
      { limit: 20, offset: 10 },
      "token-1",
      reviewer,
    );
    expect(result.current.data?.totalCount).toBe(7);
    expect(result.current.data?.plans[0]).toEqual(expect.objectContaining({ id: "a1", name: "Plan 1" }));
  });

  it("reads one plan by its assignment id, without a search term", async () => {
    const { result } = renderHook(() => useInstallationPlans({ ids: ["a1"] }), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(vi.mocked(searchActivityAssignments).mock.calls[0][0]).toEqual({
      tenantId: "in",
      roles: [IR_REVIEWER_ROLE],
      assignedTo: "u1",
      ids: ["a1"],
    });
  });

  it("does not search for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });

    const { result } = renderHook(() => useInstallationPlans(), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(searchActivityAssignments).not.toHaveBeenCalled();
  });
});
