import { Search } from "lucide-react";
import type * as React from "react";

import { cn } from "@/ui/lib/utils";
import { Input } from "./ui/input";

interface SearchInputProps extends React.ComponentProps<"input"> {
  /** Classes for the wrapper, which carries the width and outer spacing. */
  wrapperClassName?: string;
}

/**
 * Style guide "Search bar": 32px tall, 6px 12px padding, 4px corners, a 20px search icon and a 4px
 * gap before the text, Neutral_400 placeholder. The icon is Neutral_400 while empty and Neutral_300
 * once the bar is selected or filled. Disabled: Neutral_300 fill and border, white text and icon.
 * Selected and the rest come from the shared Input.
 */
export function SearchInput({ className, wrapperClassName, ...props }: SearchInputProps) {
  return (
    <div className={cn("group/search relative", wrapperClassName)}>
      <Search
        strokeWidth={1.8}
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-neutral-400",
          "group-focus-within/search:text-neutral-300 group-has-[input:not(:placeholder-shown)]/search:text-neutral-300",
          "group-has-[input:disabled]/search:text-neutral-25",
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
