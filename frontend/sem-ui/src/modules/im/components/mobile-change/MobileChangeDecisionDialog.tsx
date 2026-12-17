import { translateOr, useTranslate, type MobileChangeRequestView } from "@/shared";
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  cn,
} from "@/ui";
import { useId, useState } from "react";
import {
  COMMENT_MAX_LENGTH,
  fillPlaceholders,
  formatRequestNumber,
  REJECT_COMMENT_REQUIRED,
  type MobileChangeDecision,
} from "../../utils/mobile-change-review";
import { DIALOG_FOOTER_BUTTON, TEXTAREA_CLASS } from "../common/control-styles";
import { Field } from "../raise/StepCard";

interface MobileChangeDecisionDialogProps {
  decision: MobileChangeDecision;
  request: MobileChangeRequestView;
  isSubmitting: boolean;
  /** Called with the trimmed comment, possibly empty. */
  onConfirm: (comment: string) => void;
  onClose: () => void;
}

/**
 * The popup the CRM confirms an Approve or Reject in (micro-ui's DecisionModal): what will happen
 * to the number, an optional comment on approval and a required reason on rejection.
 */
export function MobileChangeDecisionDialog({
  decision,
  request,
  isSubmitting,
  onConfirm,
  onClose,
}: MobileChangeDecisionDialogProps) {
  const { t } = useTranslate();
  const commentId = useId();
  const [comment, setComment] = useState("");
  const [showError, setShowError] = useState(false);

  const isReject = decision === "REJECT";
  const commentRequired = isReject && REJECT_COMMENT_REQUIRED;
  const trimmed = comment.trim();
  const missingRequiredComment = commentRequired && !trimmed;

  const vars = {
    userName: request.userName || "-",
    current: formatRequestNumber(request.currentMobileNumber),
    next: formatRequestNumber(request.newMobileNumber),
  };

  const confirm = () => {
    // Guards a double click while the call is in flight.
    if (isSubmitting) {
      return;
    }
    if (missingRequiredComment) {
      setShowError(true);
      return;
    }
    onConfirm(trimmed);
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-[calc(100%-2rem)] gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">
            {isReject
              ? translateOr(t, "MOBILE_CHANGE_REJECT_TITLE", "Reject mobile number change")
              : translateOr(t, "MOBILE_CHANGE_APPROVE_TITLE", "Approve mobile number change")}
          </DialogTitle>
          <DialogDescription className="text-body-9 text-neutral-600">
            {isReject
              ? fillPlaceholders(
                  translateOr(
                    t,
                    "MOBILE_CHANGE_REJECT_TEXT",
                    "The registered number of {{userName}} will stay {{current}}. The user will see your remark.",
                  ),
                  vars,
                )
              : fillPlaceholders(
                  translateOr(
                    t,
                    "MOBILE_CHANGE_APPROVE_TEXT",
                    "The registered number of {{userName}} will change from {{current}} to {{next}}.",
                  ),
                  vars,
                )}
          </DialogDescription>
        </DialogHeader>

        <Field
          label={
            commentRequired
              ? translateOr(t, "MOBILE_CHANGE_COMMENT_LABEL", "Comment")
              : translateOr(t, "MOBILE_CHANGE_COMMENT_OPTIONAL", "Comment (optional)")
          }
          required={commentRequired}
          htmlFor={commentId}
          error={
            showError && missingRequiredComment
              ? translateOr(t, "MOBILE_CHANGE_COMMENT_REQUIRED", "Please enter the reason for rejecting this request")
              : undefined
          }
        >
          <textarea
            id={commentId}
            rows={3}
            value={comment}
            maxLength={COMMENT_MAX_LENGTH}
            placeholder={translateOr(t, "MOBILE_CHANGE_COMMENT_PLACEHOLDER", "Enter a comment")}
            aria-invalid={showError && missingRequiredComment ? true : undefined}
            onChange={(event) => {
              setComment(event.target.value);
              setShowError(false);
            }}
            className={cn(TEXTAREA_CLASS, "aria-invalid:border-destructive")}
          />
        </Field>

        <DialogFooter className="flex-row justify-end gap-3 pt-1">
          <Button type="button" variant="outline" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={onClose}>
            {translateOr(t, "MOBILE_CHANGE_GO_BACK", "Go Back")}
          </Button>
          <Button type="button" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={confirm} loading={isSubmitting}>
            {isReject
              ? translateOr(t, "MOBILE_CHANGE_CONFIRM_REJECT", "Reject")
              : translateOr(t, "MOBILE_CHANGE_CONFIRM_APPROVE", "Approve")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
