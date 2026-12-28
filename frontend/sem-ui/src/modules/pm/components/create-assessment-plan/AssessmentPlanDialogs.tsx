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

interface ConfirmSubmitAssessmentPlanDialogProps {
  open: boolean;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Asked before a draft assessment plan is activated: its assessors are then told to start. */
export function ConfirmSubmitAssessmentPlanDialog({
  open,
  isSubmitting,
  onCancel,
  onConfirm,
}: Readonly<ConfirmSubmitAssessmentPlanDialogProps>) {
  const { t } = useTranslate();

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{translateOr(t, "ES_PM_SUBMIT_ASSESSMENT_PLAN", "Submit Assessment Plan")}</AlertDialogTitle>
          <AlertDialogDescription>
            {translateOr(
              t,
              "ES_PM_CONFIRM_SUBMIT_ASSESSMENT_PLAN",
              "Once submitted, the assessment plan is active and can't go back to draft. Its places can be added to but not removed.",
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

interface AssessmentPlanSubmittedDialogProps {
  /** The plan's name once the wizard has finished; closed until then. */
  planName: string | null;
  /** An active plan was edited rather than a draft submitted. */
  updated: boolean;
  actions: ReactNode;
}

/** What the wizard ends on: the plan's name, and where to go next. */
export function AssessmentPlanSubmittedDialog({ planName, updated, actions }: Readonly<AssessmentPlanSubmittedDialogProps>) {
  const { t } = useTranslate();

  return (
    <SuccessDialog
      open={planName !== null}
      title={
        updated
          ? translateOr(t, "PM_COMMON_ASSESSMENT_PLAN_UPDATED", "Assessment Plan Updated")
          : translateOr(t, "PM_COMMON_ASSESSMENT_PLAN_CREATED", "Assessment Plan Created")
      }
      actions={actions}
    >
      <p className="wrap-anywhere">
        {translateOr(t, "PM_COMMON_ASSESSMENT_PLAN_NAME", "Assessment Plan Name")} {planName}
      </p>
      <p>
        {updated
          ? translateOr(t, "ES_PM_ASSESSMENT_PLAN_UPDATED_DESC", "Your changes to the assessment plan have been saved.")
          : translateOr(
              t,
              "ES_PM_ASSESSMENT_PLAN_CREATED_DESC",
              "The assessment plan is active. The assessors can now start assessing its facilities.",
            )}
      </p>
    </SuccessDialog>
  );
}
