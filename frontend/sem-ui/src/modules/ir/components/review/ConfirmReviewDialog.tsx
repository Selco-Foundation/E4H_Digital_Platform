import { translateOr, useTranslate } from "@/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui";
import type { ReviewDecision } from "../../hooks/use-submit-review";
import { fillPlaceholders } from "../../utils/rejection-reasons";

interface ConfirmReviewDialogProps {
  decision: ReviewDecision | null;
  facilityName: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before approving or rejecting a report: the decision can't be undone. */
export function ConfirmReviewDialog({ decision, facilityName, isSubmitting, onCancel, onConfirm }: ConfirmReviewDialogProps) {
  const { t } = useTranslate();

  const message =
    decision === "reject"
      ? translateOr(
          t,
          "QC_CONFIRM_REJECT_INSTALLATION_REPORT",
          "Are you sure you want to reject the installation report of {{facilityName}}?",
        )
      : translateOr(
          t,
          "QC_CONFIRM_APPROVE_INSTALLATION_REPORT",
          "Are you sure you want to approve the installation report of {{facilityName}}?",
        );

  return (
    <AlertDialog open={decision !== null} onOpenChange={(open) => !open && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "CORE_COMMON_ALERT", "Alert")}</AlertDialogTitle>
          <AlertDialogDescription className="space-y-2">
            <span className="block wrap-anywhere">{fillPlaceholders(message, { facilityName })}</span>
            <span className="block text-failure-100">
              {translateOr(t, "QC_ACTION_CANNOT_BE_REVERSED", "This action cannot be reversed.")}
            </span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={isSubmitting}
            onClick={(event) => {
              // Stay open until the request finishes; the page closes it.
              event.preventDefault();
              onConfirm();
            }}
          >
            {translateOr(t, "CORE_COMMON_CONFIRM", "Confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
