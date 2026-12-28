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

interface ConfirmBulkApproveDialogProps {
  open: boolean;
  /** Ticked rows; ignored when `allSelected`. */
  count: number;
  /** Every match of the search and filters, on every page. */
  allSelected: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before every bulk approve: approving can't be undone. */
export function ConfirmBulkApproveDialog({
  open,
  count,
  allSelected,
  isSubmitting,
  onCancel,
  onConfirm,
}: ConfirmBulkApproveDialogProps) {
  const { t } = useTranslate();

  // The count is joined to translated fragments: translateOr has no interpolation.
  const description = allSelected
    ? translateOr(
        t,
        "QC_CONFIRM_APPROVE_ALL_DESCRIPTION",
        "This will approve every installation waiting for your review that matches the current search and filters, on every page. This can't be undone.",
      )
    : `${translateOr(t, "QC_CONFIRM_APPROVE_SELECTED_DESCRIPTION_PREFIX", "This will approve the")} ${count} ${translateOr(
        t,
        "QC_CONFIRM_APPROVE_SELECTED_DESCRIPTION_SUFFIX",
        "selected installations. This can't be undone.",
      )}`;

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !nextOpen && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translateOr(t, "QC_CONFIRM_APPROVE_SELECTED_TITLE", "Approve selected installations?")}
          </AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm" disabled={isSubmitting}>{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction size="sm"
            disabled={isSubmitting}
            onClick={(event) => {
              // Stay open until the request finishes; the page closes it.
              event.preventDefault();
              onConfirm();
            }}
          >
            {translateOr(t, "CORE_COMMON_APPROVE", "Approve")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
