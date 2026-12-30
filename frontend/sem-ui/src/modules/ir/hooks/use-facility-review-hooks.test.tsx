import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchMdmsMasters: vi.fn(),
  tenantId: () => "state",
}));
vi.mock("@/shared/api/activity-facility", () => ({ searchActivityFacilities: vi.fn() }));
vi.mock("../services/activity-facility", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/activity-facility")>()),
  updateActivityFacilityWorkflow: vi.fn(),
}));

import { fetchMdmsMasters, useAuthStore } from "@/shared";
import { searchActivityFacilities } from "@/shared/api/activity-facility";
import { updateActivityFacilityWorkflow } from "../services/activity-facility";
import { IR_REVIEWER_ROLE } from "../utils/access";
import { useFacilityReview } from "./use-facility-review";
import { useRejectionReasonOptions } from "./use-review-masters";
import { toSubmitReviewBody, useSubmitReview } from "./use-submit-review";

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] };
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.clearAllMocks();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useFacilityReview", () => {
  it("searches the one installation assigned to the reviewer and maps it", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({
      facility: [{ activityFacility: { id: "af1", status: "SUBMITTED_BY_SUPERVISOR", facility: { facility_name: "PHC" } } }],
    });

    const { result } = renderHook(() => useFacilityReview("af1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      { tenantId: "in", ids: ["af1"], assignedRoles: [IR_REVIEWER_ROLE] },
      { limit: 1, offset: 0 },
      "token-1",
      reviewer,
    );
    expect(result.current.data?.facility).toMatchObject({ id: "af1", facilityName: "PHC" });
  });

  it("is null when the installation isn't found", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({ facility: [] });

    const { result } = renderHook(() => useFacilityReview("af1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("doesn't search for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    renderHook(() => useFacilityReview("af1"), { wrapper });

    expect(searchActivityFacilities).not.toHaveBeenCalled();
  });
});

describe("useRejectionReasonOptions", () => {
  it("reads the rejection reasons, Other last", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      RejectionReasons: [{ code: "OTHER", name: "Other" }, { code: "B", name: "Blurry" }, { code: "X" }],
    });

    const { result } = renderHook(() => useRejectionReasonOptions(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("state", "Installation", ["RejectionReasons"], "token-1", reviewer);
    expect(result.current.data).toEqual([
      { code: "B", name: "Blurry" },
      { code: "OTHER", name: "Other" },
    ]);
  });
});

describe("toSubmitReviewBody", () => {
  it("approves with no comments, sending the documents back", () => {
    expect(
      toSubmitReviewBody({ activityFacilityId: "af1", decision: "approve", documents: [{ fileStoreId: "f1" }] }),
    ).toEqual({
      activityFacilityId: "af1",
      workflow: { action: "APPROVE", comment: "Approved by Installation Reviewer", documents: [{ fileStoreId: "f1" }] },
      transactions: [{ comments: [] }],
    });
  });

  it("rejects with one comment per reason", () => {
    const body = toSubmitReviewBody({
      activityFacilityId: "af1",
      decision: "reject",
      documents: [],
      reasons: { PANEL: [{ id: "1", reason: "Blurry", comment: "" }] },
      sectionLabels: { PANEL: "Panel Summary" },
    });

    expect(body.workflow.action).toBe("REJECT_AND_ASSIGN_FOR_FIELD_QC");
    expect(body.workflow.comment).toBe("Rejected by Installation Reviewer");
    expect(body.transactions[0].comments).toEqual([
      {
        commentMessage: JSON.stringify({ reason: "Blurry", comment: "", sectionLabel: "Panel Summary" }),
        assetType: "PANEL",
      },
    ]);
  });
});

describe("useSubmitReview", () => {
  it("sends the decision and refreshes the lists it appears in", async () => {
    vi.mocked(updateActivityFacilityWorkflow).mockResolvedValue({});
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useSubmitReview(), { wrapper });
    await act(() => result.current.mutateAsync({ activityFacilityId: "af1", decision: "approve", documents: [] }));

    expect(updateActivityFacilityWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ activityFacilityId: "af1" }),
      "token-1",
      reviewer,
    );
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0])).toEqual([
      "activity-facilities",
      "ir-installation-plans",
      "activity-facility-detail",
    ]);
  });
});
