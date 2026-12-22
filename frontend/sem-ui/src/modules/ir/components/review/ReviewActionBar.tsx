import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";

interface ReviewActionBarProps {
  hasAnyReason: boolean;
  isSubmitting: boolean;
  onApprove: () => void;
  onReject: () => void;
}

/**
 * The decision on the whole report. With no rejection reason only Approve is enabled; once any
 * section has a reason only Reject is, and it sends every reason given.
 */
export function ReviewActionBar({ hasAnyReason, isSubmitting, onApprove, onReject }: ReviewActionBarProps) {
  const { t } = useTranslate();

  return (
    <div className="flex items-center justify-end gap-3 border-t border-neutral-200 pt-4">
      <Button type="button" variant="outline" size="lg" disabled={hasAnyReason || isSubmitting} onClick={onApprove}>
        {translateOr(t, "CORE_COMMON_APPROVE", "Approve")}
      </Button>
      <Button type="button" variant="destructive" size="lg" disabled={!hasAnyReason || isSubmitting} onClick={onReject}>
        {translateOr(t, "CORE_COMMON_REJECT", "Reject")}
      </Button>
    </div>
  );
}
