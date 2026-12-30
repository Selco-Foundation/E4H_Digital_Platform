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
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/ui";
import { useId, useState } from "react";
import type { AssessmentResult } from "../../types/assessment-details";

/** The decision waiting on a dialog: what it does, to which facilities. */
export type PendingAssessmentAction =
  | { kind: "ASSIGN_ONSITE"; ids: string[] }
  | { kind: "BLOCK_REMOTE_PENDING" | "BULK_NOT_SUPPORTED" }
  | {
      kind: "WARN_ONSITE_PENDING" | "WARN_ONSITE_NOT_INITIATED" | "PROCEED" | "REASON_REQUIRED";
      target: AssessmentResult;
      ids: string[];
    };

interface DialogText {
  title: string;
  description?: string;
  message?: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Says why nothing can be done: one button that only closes it. */
  informational?: boolean;
}

// The style guide's text box: 3.5px corners, no resize handle, a faint placeholder.
const TEXTAREA_CLASS =
  "w-full resize-none rounded-[3.5px] border border-neutral-300 bg-neutral-25 px-3 py-2 text-body-9 text-neutral-950 outline-none placeholder:text-neutral-300 focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-100";

// The destructive Button's colours, for the dialog's action button, which has no variant.
const DESTRUCTIVE_ACTION = "bg-destructive text-white hover:bg-destructive/90 active:bg-destructive/90";

// Dialog buttons (Button size="sm"): full width side by side on phones.
const DIALOG_FOOTER_BUTTON = "flex-1 sm:flex-none";

const REASON_MAX_LENGTH = 500;

function useDialogText(action: PendingAssessmentAction | null, facilityName?: string): DialogText | null {
  const { t } = useTranslate();
  if (!action || action.kind === "REASON_REQUIRED") return null;

  const statusLabel = (code: string) => translateOr(t, `PM_ASSESSMENT_FACILITY_STATUS_${code}`, code);
  // The count is joined to translated fragments: translateOr has no interpolation.
  // One facility is named; several are counted.
  const message = (count: number, status: string) =>
    `${translateOr(t, "PM_ASSESSMENT_CONFIRM_ACTION_MESSAGE_PREFIX", "This will change the status of")} ${
      facilityName ?? `${count} ${translateOr(t, "PM_ASSESSMENT_FACILITIES_UNIT", "facilities")}`
    } ${translateOr(t, "PM_ASSESSMENT_CONFIRM_ACTION_MESSAGE_TO", "to")} '${statusLabel(status)}'.`;
  const confirm = translateOr(t, "CORE_COMMON_CONFIRM", "Confirm");

  switch (action.kind) {
    case "ASSIGN_ONSITE":
      return {
        title: translateOr(t, "PM_ASSESSMENT_CONFIRM_ONSITE_TITLE", "Assign for on-site assessment?"),
        description: translateOr(
          t,
          "PM_ASSESSMENT_CONFIRM_ONSITE_DESC",
          "The selected facilities will be sent for an on-site assessment.",
        ),
        message: message(action.ids.length, "PENDING"),
        confirmLabel: translateOr(t, "PM_ASSESSMENT_ACTION_ASSIGN_ONSITE", "Assign for On-site Assessment"),
      };
    case "BLOCK_REMOTE_PENDING":
      return {
        title: translateOr(t, "PM_ASSESSMENT_BLOCK_REMOTE_PENDING_TITLE", "Remote assessment pending"),
        description: translateOr(
          t,
          "PM_ASSESSMENT_BLOCK_REMOTE_PENDING_DESC",
          "A result can be set only once the remote assessment of every selected facility is complete.",
        ),
        confirmLabel: translateOr(t, "CORE_COMMON_DISMISS", "Dismiss"),
        informational: true,
      };
    case "BULK_NOT_SUPPORTED":
      return {
        title: translateOr(t, "PM_ASSESSMENT_BULK_NOT_SUPPORTED_TITLE", "Bulk action not supported"),
        description: translateOr(
          t,
          "PM_ASSESSMENT_BULK_NOT_SUPPORTED_DESC",
          "Some of the selected facilities need a reason for this result. Mark them separately.",
        ),
        confirmLabel: translateOr(t, "CORE_COMMON_OK", "OK"),
        informational: true,
      };
    case "WARN_ONSITE_PENDING":
      return {
        title: translateOr(t, "PM_ASSESSMENT_WARN_ONSITE_PENDING_TITLE", "On-site assessment pending"),
        description: translateOr(
          t,
          "PM_ASSESSMENT_WARN_ONSITE_PENDING_DESC",
          "The on-site assessment of some selected facilities is still pending. Set the result anyway?",
        ),
        confirmLabel: confirm,
        destructive: action.target === "NOT_ELIGIBLE",
      };
    case "WARN_ONSITE_NOT_INITIATED":
      return {
        title: translateOr(t, "PM_ASSESSMENT_WARN_ONSITE_NOT_INITIATED_TITLE", "On-site assessment not started"),
        description: translateOr(
          t,
          "PM_ASSESSMENT_WARN_ONSITE_NOT_INITIATED_DESC",
          "Some selected facilities have had no on-site assessment. Set the result anyway?",
        ),
        confirmLabel: confirm,
        destructive: action.target === "NOT_ELIGIBLE",
      };
    case "PROCEED":
      return action.target === "ELIGIBLE"
        ? {
            title: translateOr(t, "PM_ASSESSMENT_CONFIRM_RESULT_TITLE", "Confirm result"),
            description: translateOr(
              t,
              "PM_ASSESSMENT_CONFIRM_ELIGIBLE_DESC",
              "Eligible facilities can be included in a field plan.",
            ),
            message: message(action.ids.length, "ELIGIBLE"),
            confirmLabel: translateOr(t, "PM_ASSESSMENT_ACTION_MARK_ELIGIBLE", "Mark Eligible"),
          }
        : {
            title: translateOr(t, "PM_ASSESSMENT_CONFIRM_RESULT_TITLE", "Confirm result"),
            message: message(action.ids.length, "NOT_ELIGIBLE"),
            confirmLabel: translateOr(t, "PM_ASSESSMENT_ACTION_MARK_NOT_ELIGIBLE", "Mark Not Eligible"),
            destructive: true,
          };
  }
}

interface AssessmentActionDialogProps {
  action: PendingAssessmentAction | null;
  /** Names the one facility being decided on, in place of a count. */
  facilityName?: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Asked before every decision, which can't be undone from this list; or says why the decision
 * can't be made. Not used for a decision that needs a reason.
 */
export function AssessmentActionDialog({
  action,
  facilityName,
  isSubmitting,
  onCancel,
  onConfirm,
}: AssessmentActionDialogProps) {
  const { t } = useTranslate();
  const text = useDialogText(action, facilityName);

  return (
    <AlertDialog open={Boolean(text)} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      {text ? (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{text.title}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {text.description ? <p>{text.description}</p> : null}
                {text.message ? <p className="text-neutral-950">{text.message}</p> : null}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {text.informational ? (
              <AlertDialogAction size="sm" onClick={onCancel}>{text.confirmLabel}</AlertDialogAction>
            ) : (
              <>
                <AlertDialogCancel size="sm" disabled={isSubmitting}>
                  {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
                </AlertDialogCancel>
                <AlertDialogAction size="sm"
                  className={text.destructive ? DESTRUCTIVE_ACTION : undefined}
                  disabled={isSubmitting}
                  onClick={(event) => {
                    // Stay open until the request finishes; the page closes it.
                    event.preventDefault();
                    onConfirm();
                  }}
                >
                  {text.confirmLabel}
                </AlertDialogAction>
              </>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      ) : null}
    </AlertDialog>
  );
}

interface ReasonRequiredDialogProps {
  target: AssessmentResult;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

/**
 * Asks why the result goes against both assessments; the one reason is stored on every ticked
 * facility. Mounted only while open, so each opening starts empty.
 */
export function ReasonRequiredDialog({ target, isSubmitting, onCancel, onConfirm }: ReasonRequiredDialogProps) {
  const { t } = useTranslate();
  const reasonId = useId();
  const [reason, setReason] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && !isSubmitting && onCancel()}>
      <DialogContent className="max-w-[calc(100%-2rem)] gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">
            {translateOr(t, "PM_ASSESSMENT_REASON_REQUIRED_TITLE", "Reason required")}
          </DialogTitle>
          <DialogDescription className="text-body-9 text-neutral-600">
            {target === "ELIGIBLE"
              ? translateOr(
                  t,
                  "PM_ASSESSMENT_REASON_REQUIRED_ELIGIBLE_DESC",
                  "Both assessments found these facilities not qualified. Say why they are eligible.",
                )
              : translateOr(
                  t,
                  "PM_ASSESSMENT_REASON_REQUIRED_NOT_ELIGIBLE_DESC",
                  "Both assessments qualified these facilities. Say why they are not eligible.",
                )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <label htmlFor={reasonId} className="block text-body-10 text-neutral-950">
            {translateOr(t, "PM_ASSESSMENT_REASON_LABEL", "Reason")}
            <span className="ml-[3px] text-failure-100">*</span>
          </label>
          <textarea
            id={reasonId}
            rows={3}
            value={reason}
            maxLength={REASON_MAX_LENGTH}
            onChange={(event) => setReason(event.target.value)}
            className={TEXTAREA_CLASS}
          />
        </div>

        <DialogFooter className="flex-row justify-end gap-3 pt-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={DIALOG_FOOTER_BUTTON}
            disabled={isSubmitting}
            onClick={onCancel}
          >
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button
            type="button"
            variant={target === "NOT_ELIGIBLE" ? "destructive" : "default"}
            size="sm"
            className={DIALOG_FOOTER_BUTTON}
            disabled={!reason.trim()}
            loading={isSubmitting}
            onClick={() => onConfirm(reason.trim())}
          >
            {translateOr(t, "CORE_COMMON_CONFIRM", "Confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface CompleteAssessmentPlanDialogProps {
  open: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before the plan is closed: it can't be edited or decided on afterwards. */
export function CompleteAssessmentPlanDialog({ open, isSubmitting, onCancel, onConfirm }: CompleteAssessmentPlanDialogProps) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {translateOr(t, "PM_ASSESSMENT_COMPLETE_PLAN_TITLE", "Complete assessment plan?")}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "PM_ASSESSMENT_COMPLETE_PLAN_DESC",
              "Every facility has a result. Completing the plan closes it, and it can no longer be edited.",
            )}
          </AlertDialogDescription>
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
            {translateOr(t, "CORE_COMMON_CONFIRM", "Confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
