import type { ComponentProps } from "react";
import { cn } from "../lib/utils";
import { ChevronDownIcon, FilterIcon } from "./icons";
import { splitButtonClasses } from "./split-button";

interface FilterButtonProps extends Omit<ComponentProps<"button">, "children"> {
  label: string;
  /** The number of filters set, shown once there is one. */
  count: number;
  /** Phones: no label, and the small split button's sizes (25px halves, 16px icons), as the language switcher. */
  compact?: boolean;
}

/**
 * The button that opens the filters: the style guide's Secondary Split, Small. One button, so either
 * half opens them. Put it in a popover or sheet trigger with `asChild`.
 */
export function FilterButton({ label, count, compact, className, ...props }: FilterButtonProps) {
  const split = splitButtonClasses("outline", "sm");

  return (
    <button type="button" aria-label={compact ? label : undefined} className={cn(split.root, className)} {...props}>
      <span className={cn(split.label, compact && "min-w-[26px] gap-1 px-1 [&_svg]:size-4")}>
        <FilterIcon aria-hidden="true" />
        {compact ? count > 0 && <span className="text-body-12">{count}</span> : count ? `${label} (${count})` : label}
      </span>
      <span className={cn(split.trigger, compact && "w-[26px] [&_svg]:size-4")}>
        <span className={cn(split.divider, compact && "h-[18px]")} aria-hidden="true" />
        <ChevronDownIcon
          className={cn("transition-transform", !compact && "group-data-[state=open]:rotate-180")}
          aria-hidden="true"
        />
      </span>
    </button>
  );
}
