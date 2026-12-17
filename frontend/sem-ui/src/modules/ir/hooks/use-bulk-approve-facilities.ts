import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { bulkUpdateActivityFacilitiesWorkflow, type BulkWorkflowUpdateBody } from "../services/activity-facility";
import { STATUS_PENDING_QC_REVIEW } from "../utils/facility-filters";
import { REVIEW_FACILITIES_QUERY_KEY } from "./use-review-facilities";

export interface BulkApproveInput {
  /** The header checkbox: approve every match of the search and filters, on every page. */
  isAllSelected: boolean;
  /** The ticked rows, when not `isAllSelected`. */
  activityFacilityIds: string[];
  fieldPlanId?: string;
  activityId?: string;
  searchText?: string;
  boundaryCodes?: string[];
  statuses?: string[];
}

export type BulkApproveOutcome = "success" | "partial" | "failed";

export interface BulkApproveResult {
  outcome: BulkApproveOutcome;
  failedCount: number;
}

/** The request body, as installation-ui's QC worklist sends it. */
export function toBulkApproveBody(input: BulkApproveInput): BulkWorkflowUpdateBody {
  const body: BulkWorkflowUpdateBody = {
    workflow: { action: "APPROVE", comments: "Approved by QC" },
    isAllSelected: input.isAllSelected,
  };

  if (!input.isAllSelected) {
    return { ...body, activityFacilityIds: input.activityFacilityIds };
  }

  return {
    ...body,
    filters: {
      searchCriteria: {
        // The Status filter's picks when there are any, else only what waits for the QC team.
        statuses: input.statuses?.length ? input.statuses : [STATUS_PENDING_QC_REVIEW],
        ...(input.fieldPlanId ? { fieldPlanIds: [input.fieldPlanId] } : {}),
        ...(input.activityId ? { activityIds: [input.activityId] } : {}),
        // The same term the list was searched with, so "all" means the rows the search lists.
        ...(input.searchText ? { searchText: input.searchText } : {}),
        ...(input.boundaryCodes?.length ? { boundaryCodes: input.boundaryCodes } : {}),
      },
    },
  };
}

/** HTTP 200: all approved. 207: some failed. Any other success status is treated as a failure. */
export function toBulkApproveResult(status: number, failedIds: string[] | undefined): BulkApproveResult {
  const failedCount = failedIds?.length ?? 0;
  if (status === 200) return { outcome: "success", failedCount };
  if (status === 207) return { outcome: "partial", failedCount };
  return { outcome: "failed", failedCount };
}

/** Approves the ticked installations, or every match, then refreshes the worklist and the plans. */
export function useBulkApproveFacilities() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: BulkApproveInput): Promise<BulkApproveResult> => {
      const { status, data } = await bulkUpdateActivityFacilitiesWorkflow(toBulkApproveBody(input), accessToken!, user);
      return toBulkApproveResult(status, data?.failedProjectIDs);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: [REVIEW_FACILITIES_QUERY_KEY] });
      // The plans' pending and completion counts change too.
      void queryClient.invalidateQueries({ queryKey: ["ir-installation-plans"] });
    },
  });
}
