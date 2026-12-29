import { translateOr } from "@/shared";
import type { TFunction } from "i18next";

/** "PENDING_AT_VENDOR" as "Pending at vendor": the English for a code whose translation is missing. */
function readable(code: string): string {
  const words = code.replaceAll("_", " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The translation of `<prefix><code>`, for API codes that can't all be listed here. */
export function codeLabel(t: TFunction, prefix: string, code: string): string {
  return translateOr(t, `${prefix}${code}`, readable(code));
}
