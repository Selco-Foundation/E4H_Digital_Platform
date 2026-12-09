import { translateOr, useTranslate } from "@/shared";
import { SLA_OVERDUE_MARKER } from "../../constants/workflow";

/** Days left on the ticket's SLA, as the red pill from the Figma inbox. */
export function SlaBadge({ value }: { value: string }) {
  const { t } = useTranslate();

  if (value === "-") {
    return <span className="text-body-9 text-neutral-500">-</span>;
  }

  return (
    // 21px tall, the same as a line of table text, so a row with a pill is no taller than one without.
    <span className="sem-sla-badge-urgent h-[21px] py-0 align-middle text-body-12">
      {value === SLA_OVERDUE_MARKER ? translateOr(t, "SLA_OVERDUE", "Overdue") : value}
    </span>
  );
}
