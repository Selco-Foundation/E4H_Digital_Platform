import { translateOr, useTranslate } from "@/shared";
import type { SummaryField } from "../../utils/ticket-summary";

type Translate = (key: string) => string;

export function fieldValue(t: Translate, field: SummaryField): string {
  if (field.valueParts) {
    return field.valueParts.map((part) => translateOr(t, part.key, part.fallback)).join(" / ");
  }
  return field.valueKey ? translateOr(t, field.valueKey, field.value) : field.value;
}

/**
 * The Ticket Details card body: label over value, three to a row on desktop, in the Figma's
 * columns (352px and 400px apart from the card's left edge, the third taking the rest).
 */
export function TicketDetailsGrid({ fields }: { fields: SummaryField[] }) {
  const { t } = useTranslate();

  return (
    <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-[328px_376px_minmax(0,1fr)]">
      {fields.map((field) => (
        <div key={field.labelKey} className="min-w-0 space-y-1">
          <dt className="text-body-9 text-neutral-700">{translateOr(t, field.labelKey, field.label)}</dt>
          <dd className="text-body-10 text-neutral-950 wrap-anywhere">{fieldValue(t, field)}</dd>
        </div>
      ))}
    </dl>
  );
}
