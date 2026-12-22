import { translateOr, useTranslate } from "@/shared";
import { Wrench } from "lucide-react";

/**
 * Marks a rectification site. Extra information rather than a status, so it is outlined in the
 * brand blue on white: it shows on the tinted table rows too, and stays one text line tall.
 */
export function RectificationBadge() {
  const { t } = useTranslate();

  return (
    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-[4px] border border-primary-500 bg-neutral-25 px-1.5 text-body-13 whitespace-nowrap text-primary-500">
      <Wrench className="size-3" aria-hidden="true" />
      {translateOr(t, "COMMON_LABEL_RECTIFICATION", "Rectification")}
    </span>
  );
}
