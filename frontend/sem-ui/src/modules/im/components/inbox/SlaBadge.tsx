import { translateOr, useTranslate } from "@/shared";
import { SLA_OVERDUE_MARKER } from "../../constants/workflow";

/** Days left on the ticket's SLA, as the pale orange pill (#F79009 number) from the Figma inbox. */
export function SlaBadge({ value }: { value: string }) {
  const { t } = useTranslate();

  if (value === "-") {
    return <span className="text-body-9 text-neutral-500">-</span>;
  }

  return (
    // 32x20, as the design; no taller than a line of text, so it never changes a row's height.
    <span className="sem-sla-badge-warning h-5 py-0 align-middle text-body-12">
      {value === SLA_OVERDUE_MARKER ? translateOr(t, "SLA_OVERDUE", "Overdue") : value}
    </span>
  );
}
