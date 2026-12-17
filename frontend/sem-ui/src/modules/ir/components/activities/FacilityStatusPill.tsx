import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { facilityStatusTone, type FacilityStatusTone } from "../../utils/facility-filters";

const TONE_CLASS: Record<FacilityStatusTone, string> = {
  // Waiting for this team: one step darker than the tinted rows (Primary_50), so it shows on both.
  pending: "bg-primary-100 text-primary-700",
  approved: "bg-success text-success-foreground",
  rejected: "bg-destructive/10 text-destructive",
  flagged: "bg-warning text-warning-foreground",
  neutral: "bg-neutral-100 text-neutral-700",
};

/** An installation's workflow status, one text line tall so it never changes a row's height. */
export function FacilityStatusPill({ status }: { status: string }) {
  const { t } = useTranslate();

  if (!status) {
    return <span>-</span>;
  }

  return (
    <span
      className={cn(
        "inline-flex h-5 max-w-full items-center rounded-full px-2 text-body-13 whitespace-nowrap",
        TONE_CLASS[facilityStatusTone(status)],
      )}
    >
      <span className="truncate">{translateOr(t, `CS_${status}`, status)}</span>
    </span>
  );
}
