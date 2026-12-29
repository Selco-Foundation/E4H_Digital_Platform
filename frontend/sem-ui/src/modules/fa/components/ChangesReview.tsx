import { translateOr, useTranslate } from "@/shared";
import { Button, DIALOG_FIELDS, DIALOG_FOOTER, DIALOG_FOOTER_BUTTON, DialogFooter } from "@/ui";
import type { ReactNode } from "react";

interface ChangesReviewProps {
  description?: string;
  /** What is changing. */
  children: ReactNode;
  /** What else the change will do. */
  warnings: string[];
  isSaving: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

/** The last step of an edit that reaches beyond its form. It takes the form's place in the same dialog. */
export function ChangesReview({ description, children, warnings, isSaving, onBack, onConfirm }: ChangesReviewProps) {
  const { t } = useTranslate();

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className={DIALOG_FIELDS}>
        {description ? <p className="text-body-9 text-neutral-600">{description}</p> : null}
        {children}
        {warnings.length ? (
          <ul className="space-y-2 rounded-lg border border-warning-100 bg-warning px-4 py-3 text-body-9 text-warning-foreground">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <DialogFooter className={DIALOG_FOOTER}>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className={DIALOG_FOOTER_BUTTON}
          disabled={isSaving}
          onClick={onBack}
        >
          {translateOr(t, "CORE_COMMON_BACK", "Back")}
        </Button>
        <Button
          type="button"
          size="lg"
          className={DIALOG_FOOTER_BUTTON}
          disabled={isSaving}
          loading={isSaving}
          onClick={onConfirm}
        >
          {translateOr(t, "FA_SAVE_CHANGES", "Save changes")}
        </Button>
      </DialogFooter>
    </div>
  );
}
