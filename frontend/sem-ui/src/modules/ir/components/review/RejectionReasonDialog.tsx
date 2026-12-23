import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui";
import { useId, useState } from "react";
import type { RejectionReasonOption } from "../../types/rejection-reason";
import { isOtherReason } from "../../utils/rejection-reasons";
import { DIALOG_FOOTER_BUTTON, SELECT_TRIGGER, TEXTAREA_CLASS } from "./control-styles";

export interface RejectionReasonDraft {
  /** The MDMS reason's name. */
  reason: string;
  comment: string;
}

interface RejectionReasonDialogProps {
  /** The section the reason is for, shown under the title. */
  sectionTitle: string;
  /** The reasons the section can still be given. */
  options: RejectionReasonOption[];
  /** The reason being edited; absent when adding one. */
  initialValue?: RejectionReasonDraft;
  onSubmit: (draft: RejectionReasonDraft) => void;
  /** Editing only. */
  onDelete?: () => void;
  onClose: () => void;
}

/**
 * Adds one rejection reason to a section of the report, or edits or deletes one. "Other" needs a
 * comment saying what the reason is. Mounted only while open, so each opening starts fresh.
 */
export function RejectionReasonDialog({
  sectionTitle,
  options,
  initialValue,
  onSubmit,
  onDelete,
  onClose,
}: RejectionReasonDialogProps) {
  const { t } = useTranslate();
  const reasonId = useId();
  const commentId = useId();
  const [reason, setReason] = useState(initialValue?.reason ?? "");
  const [comment, setComment] = useState(initialValue?.comment ?? "");
  const [showError, setShowError] = useState(false);

  const isEditing = Boolean(initialValue);
  const commentMissing = isOtherReason(reason) && !comment.trim();

  const save = () => {
    if (!reason) return;
    if (commentMissing) {
      setShowError(true);
      return;
    }
    onSubmit({ reason, comment: comment.trim() });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent className="max-w-[calc(100%-2rem)] gap-5 rounded-[24px] bg-neutral-25 p-6 sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="text-h7 text-neutral-950">
            {isEditing
              ? translateOr(t, "QC_INSTALLATION_EDIT_REJECTION_REASON", "Edit Rejection Reason")
              : translateOr(t, "CS_ACTION_ADD_REJECTION_REASON", "Add Rejection Reason")}
          </DialogTitle>
          <DialogDescription className="text-body-9 text-neutral-600 wrap-anywhere">{sectionTitle}</DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <label id={reasonId} className="block text-body-10 text-neutral-950">
            {translateOr(t, "CORE_COMMON_REASON", "Reason")}
            <span className="ml-[3px] text-failure-100">*</span>
          </label>
          <Select
            value={reason}
            onValueChange={(value) => {
              setReason(value);
              setShowError(false);
            }}
          >
            <SelectTrigger className={SELECT_TRIGGER} aria-labelledby={reasonId}>
              <SelectValue placeholder={translateOr(t, "QC_SELECT_REJECTION_REASON", "Select a reason")} />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.code} value={option.name}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={commentId} className="block text-body-10 text-neutral-950">
            {translateOr(t, "QC_REJECTION_REASON_COMMENT", "Comment")}
            {isOtherReason(reason) ? <span className="ml-[3px] text-failure-100">*</span> : null}
          </label>
          <textarea
            id={commentId}
            rows={3}
            value={comment}
            placeholder={translateOr(t, "ES_ADDITIONAL_DETAILS_PLACEHOLDER", "Add details")}
            aria-invalid={showError && commentMissing ? true : undefined}
            onChange={(event) => {
              setComment(event.target.value);
              setShowError(false);
            }}
            className={cn(TEXTAREA_CLASS, "aria-invalid:border-destructive")}
          />
          {showError && commentMissing ? (
            <p role="alert" className="text-body-12 text-failure-100">
              {translateOr(t, "OTHER_ERRMSG", "Please add a comment for this reason")}
            </p>
          ) : null}
        </div>

        <DialogFooter className="flex-row justify-end gap-3 pt-1">
          {onDelete ? (
            <Button
              type="button"
              variant="destructive"
              size="lg"
              className={cn(DIALOG_FOOTER_BUTTON, "sm:mr-auto")}
              onClick={() => {
                onDelete();
                onClose();
              }}
            >
              {translateOr(t, "CORE_COMMON_DELETE", "Delete")}
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="lg" className={DIALOG_FOOTER_BUTTON} onClick={onClose}>
            {translateOr(t, "CS_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button type="button" size="lg" className={DIALOG_FOOTER_BUTTON} disabled={!reason} onClick={save}>
            {translateOr(t, "CS_COMMON_SAVE", "Save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
