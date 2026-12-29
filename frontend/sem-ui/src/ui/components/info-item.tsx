import { translateOr, useTranslate } from "@/shared";
import type { ReactNode } from "react";

/** Label over value, as im's Ticket Details. Goes inside a `<dl>`; an empty value shows "N/A". */
export function InfoItem({ label, value }: { label: string; value?: ReactNode }) {
  const { t } = useTranslate();
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-body-9 text-neutral-700">{label}</dt>
      <dd className="text-body-10 wrap-anywhere text-neutral-950">
        {value || translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "N/A")}
      </dd>
    </div>
  );
}

/** FormSectionCard props for a details card: a ruled header with a 16px title. */
export const INFO_CARD = {
  divider: true,
  titleClassName: "text-body-8 text-neutral-950",
  className: "border border-neutral-200 p-4 md:py-6",
};

/** The `<dl>` of a details card. */
export const INFO_GRID = "grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4";
