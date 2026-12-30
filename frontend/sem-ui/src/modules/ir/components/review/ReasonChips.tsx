import { translateOr, useTranslate } from "@/shared";
import { X } from "lucide-react";
import type { RejectionReason } from "../../types/rejection-reason";

interface ReasonChipsProps {
  reasons: RejectionReason[];
  onEdit: (reason: RejectionReason) => void;
  onRemove: (reasonId: string) => void;
}

/** A section's rejection reasons: one opens it for editing, its cross removes it. */
export function ReasonChips({ reasons, onEdit, onRemove }: ReasonChipsProps) {
  const { t } = useTranslate();

  if (!reasons.length) {
    return null;
  }

  return (
    <ul className="flex flex-wrap gap-2">
      {reasons.map((reason) => (
        <li
          key={reason.id}
          className="inline-flex max-w-full items-center gap-1.5 rounded-2xl bg-destructive/10 px-3 py-1 text-body-13 text-destructive"
        >
          <button type="button" onClick={() => onEdit(reason)} className="min-w-0 cursor-pointer text-left wrap-anywhere">
            {reason.reason}
            {reason.comment ? ` — ${reason.comment}` : ""}
          </button>
          <button
            type="button"
            onClick={() => onRemove(reason.id)}
            aria-label={`${translateOr(t, "CORE_COMMON_DELETE", "Delete")} ${reason.reason}`}
            className="shrink-0 cursor-pointer"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
