import type * as React from "react";

import { cn } from "@/ui/lib/utils";
import { Input } from "./ui/input";

interface SearchInputProps extends React.ComponentProps<"input"> {
  /** Classes for the wrapper, which carries the width and outer spacing. */
  wrapperClassName?: string;
  /** Classes for the search icon, e.g. a different colour where a design asks for one. */
  iconClassName?: string;
}

/**
 * Style guide "Search bar": 32px tall, 6px 12px padding, 4px corners, a 20px search icon and a 4px
 * gap before the text, Neutral_400 placeholder. The icon is Neutral_400 while empty and Neutral_300
 * once the bar is selected or filled. Disabled: Neutral_300 fill and border, white text and icon.
 * Selected and the rest come from the shared Input.
 */
/**
 * The style guide's search icon, drawn from its Figma geometry (20px box, a 12px circle at 2,2 and a
 * 5px handle from 13,13, 1.5 stroke); lucide's Search has a larger circle and a longer handle.
 */
function SearchIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="8" cy="8" r="6" />
      <path d="M13 13l3.5 3.5" />
    </svg>
  );
}

export function SearchInput({ className, wrapperClassName, iconClassName, ...props }: SearchInputProps) {
  return (
    <div className={cn("group/search relative", wrapperClassName)}>
      <SearchIcon
        className={cn(
          "pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-neutral-400",
          "group-focus-within/search:text-neutral-300 group-has-[input:not(:placeholder-shown)]/search:text-neutral-300",
          "group-has-[input:disabled]/search:text-neutral-25",
          iconClassName,
        )}
      />
      <Input
        className={cn(
          "h-8 py-1.5 pr-3 pl-9 placeholder:text-neutral-400",
          "disabled:border-neutral-300 disabled:bg-neutral-300 disabled:text-neutral-25 disabled:placeholder:text-neutral-25",
          className,
        )}
        {...props}
      />
    </div>
  );
}
