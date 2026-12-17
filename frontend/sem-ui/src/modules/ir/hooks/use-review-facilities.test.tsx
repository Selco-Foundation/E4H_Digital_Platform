import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { searchActivityFacilities } from "../services/activity-facility";
import { IR_REVIEWER_ROLE } from "../utils/access";
import { useReviewFacilities } from "./use-review-facilities";

vi.mock("../services/activity-facility", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/activity-facility")>()),
  searchActivityFacilities: vi.fn(),
}));

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.mocked(searchActivityFacilities).mockReset();
  vi.mocked(searchActivityFacilities).mockResolvedValue({
    facility: [{ activityFacility: { id: "af1", status: "SUBMITTED_BY_SUPERVISOR", canAct: true } }],
    TotalCount: 12,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useReviewFacilities", () => {
  it("searches the plan's installations this reviewer reviews, with every filter", async () => {
    const { result } = renderHook(
      () =>
        useReviewFacilities({
          fieldPlanId: "fp1",
          activityCode: "INS",
          boundaryCodes: ["B1"],
          statuses: ["SCHEDULED"],
          searchText: "PHC",
          pageOffset: 10,
          pageSize: 10,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      {
        tenantId: "in",
        assignedRoles: [IR_REVIEWER_ROLE],
        fieldPlanIds: ["fp1"],
        activityCodes: ["INS"],
        boundaryCodes: ["B1"],
        statuses: ["SCHEDULED"],
        searchText: "PHC",
      },
      { limit: 10, offset: 10 },
      "token-1",
      reviewer,
    );
    expect(result.current.data?.totalCount).toBe(12);
    expect(result.current.data?.facilities[0]).toEqual(expect.objectContaining({ id: "af1", canAct: true }));
  });

  it("leaves out filters that aren't set", async () => {
    const { result } = renderHook(() => useReviewFacilities({ fieldPlanId: "fp1", statuses: [] }), { wrapper });

    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(vi.mocked(searchActivityFacilities).mock.calls[0][0]).toEqual({
      tenantId: "in",
      assignedRoles: [IR_REVIEWER_ROLE],
      fieldPlanIds: ["fp1"],
    });
  });

  it("waits for the plan's field plan", () => {
    const { result } = renderHook(() => useReviewFacilities({}), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(searchActivityFacilities).not.toHaveBeenCalled();
  });

  it("does not search for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });

    const { result } = renderHook(() => useReviewFacilities({ fieldPlanId: "fp1" }), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
  });
});
