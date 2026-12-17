import * as React from "react"

import { cn } from "@/ui/lib/utils"

/*
 * Style guide "Input Field": 36px tall, 8px 12px padding, 4px corners, white fill, Neutral_300 1px
 * border, no shadow, 14/21 regular text in Neutral_950, Neutral_300 placeholder.
 *   Selected - border turns Primary_500, still 1px, no outer ring.
 *   Error    - 2px Failure_100 border.
 *   Disabled - same white fill and border, text and placeholder in Neutral_400 (no fade).
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-sm border border-input bg-neutral-25 px-3 py-2 text-body-9 text-neutral-950 transition-[color,border-color] outline-none selection:bg-primary selection:text-primary-foreground file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-neutral-300 dark:bg-input/30",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:border-input disabled:bg-neutral-25 disabled:text-neutral-400 disabled:placeholder:text-neutral-400",
        "focus-visible:border-ring",
        "aria-invalid:border-2 aria-invalid:border-destructive",
        className
      )}
      {...props}
    />
  )
}

export { Input }
