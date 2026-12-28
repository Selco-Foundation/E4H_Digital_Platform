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
  SuccessDialog,
} from "@/ui";
import type { ReactNode } from "react";

interface ConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before a draft field plan is scheduled: its places, activities and templates then stay. */
export function ConfirmSubmitFieldPlanDialog({
  open,
  isSubmitting,
  onCancel,
  onConfirm,
}: Readonly<ConfirmDialogProps & { isSubmitting: boolean }>) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "ES_PM_SUBMIT_FIELD_PLAN", "Submit Field Plan")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "ES_PM_CONFIRM_SUBMIT_FIELD_PLAN",
              "Once submitted, the field plan is scheduled: its places, activities and ICC templates can no longer change.",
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

/** Asked before a stored assignment is taken out of the table: the user is unassigned on save. */
export function ConfirmRemoveAssignmentDialog({ open, onCancel, onConfirm }: Readonly<ConfirmDialogProps>) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "ES_PM_REMOVE_ASSIGNMENT", "Remove assignment")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "ES_PM_CONFIRM_REMOVE_ASSIGNMENT",
              "This user will be taken off the activity when you save or submit.",
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel size="sm">{translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}</AlertDialogCancel>
          <AlertDialogAction size="sm" onClick={onConfirm}>{translateOr(t, "ES_COMMON_REMOVE", "Remove")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface FieldPlanSubmittedDialogProps {
  /** The plan's name once the wizard has finished; closed until then. */
  fieldPlanName: string | null;
  /** A scheduled plan was edited rather than a draft submitted. */
  updated: boolean;
  actions: ReactNode;
}

/** What the wizard ends on: the plan's name, and where to go next. */
export function FieldPlanSubmittedDialog({ fieldPlanName, updated, actions }: Readonly<FieldPlanSubmittedDialogProps>) {
  const { t } = useTranslate();

  return (
    <SuccessDialog
      open={fieldPlanName !== null}
      title={
        updated
          ? translateOr(t, "PM_COMMON_FIELD_PLAN_UPDATED", "Field Plan Updated")
          : translateOr(t, "PM_COMMON_FIELD_PLAN_CREATED", "Field Plan Created")
      }
      actions={actions}
    >
      <p className="wrap-anywhere">
        {translateOr(t, "PM_COMMON_FIELD_PLAN_NAME", "Field Plan Name")} {fieldPlanName}
      </p>
      <p>
        {updated
          ? translateOr(t, "ES_PM_FIELD_PLAN_UPDATED_DESC", "Your changes to the field plan have been saved.")
          : translateOr(
              t,
              "ES_PM_FIELD_PLAN_CREATED_DESC",
              "The field plan is scheduled. The assigned users can now start its work.",
            )}
      </p>
    </SuccessDialog>
  );
}
