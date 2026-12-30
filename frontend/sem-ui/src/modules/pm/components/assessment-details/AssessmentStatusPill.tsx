import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { assessmentStatusTone, type AssessmentStatusTone } from "../../utils/assessment-details";

// The installation status pill's colours, so both lists read the same.
const TONE_CLASS: Record<AssessmentStatusTone, string> = {
  approved: "bg-success text-success-foreground",
  rejected: "bg-destructive/10 text-destructive",
  flagged: "bg-warning text-warning-foreground",
  neutral: "bg-neutral-100 text-neutral-700",
};

/** An assessment's or a result's status, one text line tall so it never changes a row's height. */
export function AssessmentStatusPill({ status }: { status: string }) {
  const { t } = useTranslate();

  if (!status) {
    return <span>-</span>;
  }

  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center rounded-full px-2 text-body-13 whitespace-nowrap",
        TONE_CLASS[assessmentStatusTone(status)],
      )}
    >
      <span className="truncate">{translateOr(t, `PM_ASSESSMENT_FACILITY_STATUS_${status}`, status)}</span>
    </span>
  );
}
