import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import type { ComponentProps } from "react";
import { fillPlaceholders } from "../../utils/mobile-change-review";
import { TEXTAREA_CLASS } from "./control-styles";

interface CountedTextareaProps
  extends Omit<ComponentProps<"textarea">, "value" | "onChange" | "maxLength" | "minLength"> {
  value: string;
  onChange: (value: string) => void;
  /** Typing stops here, and the counter shows it as the maximum. */
  maxLength: number;
  /** Shows "At least N characters" under the box. */
  minLength?: number;
}

/**
 * A text box with a live "n/max" counter, and an optional minimum hint. It counts the trimmed text,
 * since that is what is sent and checked.
 */
export function CountedTextarea({ value, onChange, maxLength, minLength, className, ...rest }: CountedTextareaProps) {
  const { t } = useTranslate();
  const count = value.trim().length;

  return (
    <div className="space-y-1">
      <textarea
        {...rest}
        value={value}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
        className={cn(TEXTAREA_CLASS, className)}
      />
      <div className="flex justify-between gap-2 text-body-12 text-neutral-500">
        <span>
          {minLength
            ? fillPlaceholders(translateOr(t, "IM_MIN_CHARS_HINT", "At least {{min}} characters"), { min: minLength })
            : null}
        </span>
        <span aria-live="polite">
          {fillPlaceholders(translateOr(t, "IM_CHAR_COUNT", "{{count}}/{{max}}"), { count, max: maxLength })}
        </span>
      </div>
    </div>
  );
}
