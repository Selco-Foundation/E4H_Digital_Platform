import { translateOr, useTranslate } from "@/shared";
import { SuccessDialog } from "@/ui";
import type { ReactNode } from "react";

interface ProjectSubmittedDialogProps {
  /** The project's name once the wizard has finished; closed until then. */
  projectName: string | null;
  /** A scheduled project was edited rather than a draft submitted. */
  updated: boolean;
  actions: ReactNode;
}

/** What the wizard ends on: the project's name, and where to go next. */
export function ProjectSubmittedDialog({ projectName, updated, actions }: Readonly<ProjectSubmittedDialogProps>) {
  const { t } = useTranslate();

  return (
    <SuccessDialog
      open={projectName !== null}
      title={
        updated
          ? translateOr(t, "PM_COMMON_PROJECT_UPDATED", "Project Updated")
          : translateOr(t, "PM_COMMON_PROJECT_CREATED", "Project Created")
      }
      actions={actions}
    >
      <p className="wrap-anywhere">
        {translateOr(t, "PM_COMMON_PROJECT_NAME", "Project Name")} {projectName}
      </p>
      <p>
        {updated
          ? translateOr(t, "ES_PM_PROJECT_UPDATED_DESC", "Your changes to the project have been saved.")
          : translateOr(
              t,
              "ES_PM_PROJECT_CREATED_DESC",
              "Your project has been created. You can now add assessment plans, field plans and AMCs to it.",
            )}
      </p>
    </SuccessDialog>
  );
}
