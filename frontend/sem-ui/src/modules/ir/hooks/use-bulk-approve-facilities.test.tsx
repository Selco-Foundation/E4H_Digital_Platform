import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { bulkUpdateActivityFacilitiesWorkflow } from "../services/activity-facility";
import { toBulkApproveBody, toBulkApproveResult, useBulkApproveFacilities } from "./use-bulk-approve-facilities";

vi.mock("../services/activity-facility", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/activity-facility")>()),
  bulkUpdateActivityFacilitiesWorkflow: vi.fn(),
}));

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [] };
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.mocked(bulkUpdateActivityFacilitiesWorkflow).mockReset();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("toBulkApproveBody", () => {
  const base = {
    activityFacilityIds: ["af1", "af2"],
    fieldPlanId: "fp1",
    activityId: "act1",
    searchText: "PHC",
    boundaryCodes: ["B1"],
  };

  it("sends the ticked ids", () => {
    expect(toBulkApproveBody({ ...base, isAllSelected: false })).toEqual({
      workflow: { action: "APPROVE", comments: "Approved by QC" },
      isAllSelected: false,
      activityFacilityIds: ["af1", "af2"],
    });
  });

  it("sends the list's search and filters for all, defaulting to what waits for QC", () => {
    expect(toBulkApproveBody({ ...base, isAllSelected: true })).toEqual({
      workflow: { action: "APPROVE", comments: "Approved by QC" },
      isAllSelected: true,
      filters: {
        searchCriteria: {
          statuses: ["SUBMITTED_BY_SUPERVISOR"],
          fieldPlanIds: ["fp1"],
          activityIds: ["act1"],
          searchText: "PHC",
          boundaryCodes: ["B1"],
        },
      },
    });
  });

  it("uses the Status filter's statuses for all when there are any", () => {
    const body = toBulkApproveBody({ isAllSelected: true, activityFacilityIds: [], statuses: ["SCHEDULED"] });

    expect(body.filters).toEqual({ searchCriteria: { statuses: ["SCHEDULED"] } });
  });
});

describe("toBulkApproveResult", () => {
  it("reads the outcome from the HTTP status", () => {
    expect(toBulkApproveResult(200, [])).toEqual({ outcome: "success", failedCount: 0 });
    expect(toBulkApproveResult(207, ["af2", "af3"])).toEqual({ outcome: "partial", failedCount: 2 });
    expect(toBulkApproveResult(202, undefined)).toEqual({ outcome: "failed", failedCount: 0 });
  });
});

describe("useBulkApproveFacilities", () => {
  it("approves, returns the outcome and refreshes the worklist and plans", async () => {
    vi.mocked(bulkUpdateActivityFacilitiesWorkflow).mockResolvedValue({ status: 207, data: { failedProjectIDs: ["af2"] } });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useBulkApproveFacilities(), { wrapper });

    let outcome;
    await act(async () => {
      outcome = await result.current.mutateAsync({ isAllSelected: false, activityFacilityIds: ["af1", "af2"] });
    });

    expect(outcome).toEqual({ outcome: "partial", failedCount: 1 });
    expect(bulkUpdateActivityFacilitiesWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ isAllSelected: false, activityFacilityIds: ["af1", "af2"] }),
      "token-1",
      reviewer,
    );
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ["ir-review-facilities"] }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["ir-installation-plans"] });
  });
});
