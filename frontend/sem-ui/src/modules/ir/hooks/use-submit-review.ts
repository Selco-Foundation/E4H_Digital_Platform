import { useAuthStore } from "@/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateActivityFacilityWorkflow, type WorkflowUpdateBody } from "../services/activity-facility";
import type { WorkflowDocument } from "../types/activity-facility";
import type { SectionRejectionReasons } from "../types/facility-review";
import { toRejectionComments } from "../utils/rejection-reasons";
import { FACILITY_REVIEW_QUERY_KEY } from "./use-facility-review";
import { REVIEW_FACILITIES_QUERY_KEY } from "./use-review-facilities";

export type ReviewDecision = "approve" | "reject";

export interface SubmitReviewInput {
  activityFacilityId: string;
  decision: ReviewDecision;
  /** The submission's documents, sent back unchanged. */
  documents: WorkflowDocument[];
  /** Rejecting only. */
  reasons?: SectionRejectionReasons;
  /** Each section's title, saved with its reasons for the audit trail. */
  sectionLabels?: Record<string, string>;
}

/** The request body, as installation-ui's QC review sends it. */
export function toSubmitReviewBody(input: SubmitReviewInput): WorkflowUpdateBody {
  const approve = input.decision === "approve";
  return {
    activityFacilityId: input.activityFacilityId,
    workflow: {
      action: approve ? "APPROVE" : "REJECT_AND_ASSIGN_FOR_FIELD_QC",
      comment: approve ? "Approved by Installation Reviewer" : "Rejected by Installation Reviewer",
      documents: input.documents,
    },
    transactions: [
      { comments: approve ? [] : toRejectionComments(input.reasons ?? {}, input.sectionLabels ?? {}) },
    ],
  };
}

/** Approves or rejects one installation's report, then refreshes the lists it appears in. */
export function useSubmitReview() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SubmitReviewInput) =>
      updateActivityFacilityWorkflow(toSubmitReviewBody(input), accessToken!, user),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [REVIEW_FACILITIES_QUERY_KEY] });
      void queryClient.invalidateQueries({ queryKey: ["ir-installation-plans"] });
      void queryClient.invalidateQueries({ queryKey: [FACILITY_REVIEW_QUERY_KEY] });
    },
  });
}
