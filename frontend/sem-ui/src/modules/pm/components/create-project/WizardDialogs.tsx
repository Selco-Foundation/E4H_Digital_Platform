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

interface UnsavedChangesDialogProps {
  open: boolean;
  onCancel: () => void;
  onContinue: () => void;
}

/** Asked before leaving a step whose changes haven't been saved. */
export function UnsavedChangesDialog({ open, onCancel, onContinue }: Readonly<UnsavedChangesDialogProps>) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "CORE_COMMON_ALERT", "Alert")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(t, "PM_ALERT_LOSE_UNSAVED_DATA", "You will lose the unsaved data. Do you want to continue?")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction size="sm" onClick={onContinue}>{translateOr(t, "CORE_COMMON_CONTINUE", "Continue")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface ConfirmSubmitProjectDialogProps {
  open: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before a draft project is scheduled: it can't go back to draft. */
export function ConfirmSubmitProjectDialog({
  open,
  isSubmitting,
  onCancel,
  onConfirm,
}: Readonly<ConfirmSubmitProjectDialogProps>) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "ES_PM_SUBMIT_PROJECT", "Submit Project")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "ES_PM_CONFIRM_SUBMIT_PROJECT",
              "Once submitted, the project is scheduled and plans can be added to it. It cannot go back to draft.",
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
            {translateOr(t, "CORE_COMMON_SUBMIT", "Submit")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
