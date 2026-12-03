import { translateOr, useTranslate } from "@/shared";
import { SLA_OVERDUE_MARKER } from "../../constants/workflow";

/** Days left on the ticket's SLA, as the red pill from the Figma inbox. */
export function SlaBadge({ value }: { value: string }) {
  const { t } = useTranslate();

  if (value === "-") {
    return <span className="text-body-9 text-neutral-500">-</span>;
  }

  return (
    <span className="sem-sla-badge-urgent text-body-12">
      {value === SLA_OVERDUE_MARKER ? translateOr(t, "SLA_OVERDUE", "Overdue") : value}
    </span>
  );
}
