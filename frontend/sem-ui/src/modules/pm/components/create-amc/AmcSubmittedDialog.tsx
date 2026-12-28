import { translateOr, useTranslate } from "@/shared";
import { SuccessDialog } from "@/ui";
import type { ReactNode } from "react";

interface AmcSubmittedDialogProps {
  open: boolean;
  /** Facilities were added to an existing AMC plan rather than a new one made. */
  updated: boolean;
  /** The existing plan's name; a new plan's isn't known here. */
  planName?: string;
  actions: ReactNode;
}

/** What the wizard ends on, and where to go next. */
export function AmcSubmittedDialog({ open, updated, planName, actions }: Readonly<AmcSubmittedDialogProps>) {
  const { t } = useTranslate();

  return (
    <SuccessDialog
      open={open}
      title={
        updated
          ? translateOr(t, "PM_COMMON_AMC_UPDATED", "AMC Updated")
          : translateOr(t, "PM_COMMON_AMC_CREATED", "AMC Created")
      }
      actions={actions}
    >
      {planName ? <p className="wrap-anywhere">{planName}</p> : null}
      <p>
        {updated
          ? translateOr(t, "ES_PM_AMC_UPDATED_DESC", "The facilities have been added to the AMC.")
          : translateOr(t, "ES_PM_AMC_CREATED_DESC", "The AMC has been created for the uploaded facilities.")}
      </p>
    </SuccessDialog>
  );
}
