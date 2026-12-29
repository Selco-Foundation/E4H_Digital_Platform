import * as React from "react"
import { ChevronDownIcon } from "./icons";

import { cn } from "@/ui/lib/utils"

type SplitButtonVariant = "default" | "outline"
type SplitButtonSize = "sm" | "default" | "lg"

interface SplitButtonProps {
  readonly label: React.ReactNode
  readonly onLabelClick?: React.MouseEventHandler<HTMLButtonElement>
  readonly onTriggerClick?: React.MouseEventHandler<HTMLButtonElement>
  readonly variant?: SplitButtonVariant
  readonly size?: SplitButtonSize
  readonly disabled?: boolean
  readonly className?: string
  readonly triggerAriaLabel?: string
  readonly triggerAriaExpanded?: boolean
}

// Figma "Button / Primary Split" and "Button / Secondary Split". Enabled and Disabled read as one
// pill split by a 1px divider; on Hover and Pressed the divider goes and the chevron segment
// (a square as tall as the button) takes its own fill, while the label segment keeps its colours.
// Sizes follow Button's scale: sm = Small 32px, default = Large 44px, lg = Medium 40px.
// The root carries the `group`, so a wrapper <div> or a single <button> root (a menu trigger) both
// drive the segment states; mark it data-disabled when disabled.
const SIZE_CLASSES = {
  sm: { root: "h-8 rounded-md", label: "rounded-l-md px-3 py-1 text-sm", trigger: "w-8 rounded-r-md", divider: "h-5" },
  default: { root: "h-11 rounded-[10px]", label: "rounded-l-[10px] px-6 py-2 text-lg", trigger: "w-11 rounded-r-[10px]", divider: "h-7" },
  lg: { root: "h-10 rounded-lg", label: "rounded-l-lg px-4 py-2 text-base", trigger: "w-10 rounded-r-lg", divider: "h-6" },
} as const

const VARIANT_CLASSES = {
  default: {
    label: "bg-brand-primary text-neutral-25 group-data-[disabled]:bg-neutral-300",
    trigger:
      "bg-brand-primary text-neutral-25 group-hover:bg-primary-700 group-active:bg-primary-800 group-data-[disabled]:bg-neutral-300",
    divider: "bg-neutral-25 group-hover:hidden group-active:hidden",
  },
  outline: {
    label:
      "border border-r-0 border-brand-primary bg-neutral-25 text-brand-primary group-hover:border-primary-700 group-hover:text-primary-400 group-active:border-primary-800 group-active:text-primary-700 group-data-[disabled]:border-neutral-300 group-data-[disabled]:text-neutral-300",
    trigger:
      "border border-l-0 border-brand-primary bg-neutral-25 text-neutral-400 group-hover:border-primary-700 group-hover:bg-primary-400 group-hover:text-neutral-25 group-active:border-primary-800 group-active:bg-primary-700 group-active:text-neutral-25 group-data-[disabled]:border-neutral-300 group-data-[disabled]:text-neutral-300",
    // On hover and pressed the divider becomes the full-height stroke between the segments.
    divider:
      "-translate-x-px bg-neutral-400 group-hover:h-full group-hover:bg-primary-700 group-active:h-full group-active:bg-primary-800 group-data-[disabled]:bg-neutral-300",
  },
} as const

function splitButtonClasses(variant: SplitButtonVariant = "default", size: SplitButtonSize = "default") {
  const s = SIZE_CLASSES[size]
  const v = VARIANT_CLASSES[variant]
  return {
    root: cn(
      "group inline-flex shrink-0 cursor-pointer items-stretch font-poppins font-semibold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[disabled]:pointer-events-none data-[disabled]:cursor-not-allowed",
      s.root,
    ),
    label: cn("inline-flex flex-1 items-center justify-center gap-2 transition-colors [&_svg]:size-5 [&_svg]:stroke-[1.5]", s.label, v.label),
    trigger: cn("relative inline-flex shrink-0 items-center justify-center transition-colors [&_svg]:size-5 [&_svg]:stroke-[1.5]", s.trigger, v.trigger),
    divider: cn(
      "pointer-events-none absolute top-1/2 left-0 w-px -translate-x-1/2 -translate-y-1/2",
      s.divider,
      v.divider,
    ),
  }
}

function SplitButton({
  label,
  onLabelClick,
  onTriggerClick,
  variant = "default",
  size = "default",
  disabled,
  className,
  triggerAriaLabel = "More actions",
  triggerAriaExpanded,
}: SplitButtonProps) {
  const handleTrigger = onTriggerClick ?? onLabelClick
  const c = splitButtonClasses(variant, size)

  return (
    <div data-slot="split-button" data-disabled={disabled || undefined} className={cn(c.root, className)}>
      <button
        type="button"
        data-slot="split-button-label"
        className={cn(c.label, "cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
        onClick={onLabelClick}
        disabled={disabled}
      >
        {label}
      </button>
      <button
        type="button"
        data-slot="split-button-trigger"
        className={cn(c.trigger, "cursor-pointer outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
        onClick={handleTrigger}
        disabled={disabled}
        aria-label={triggerAriaLabel}
        aria-haspopup="menu"
        aria-expanded={triggerAriaExpanded}
      >
        <span aria-hidden="true" className={c.divider} />
        <ChevronDownIcon className={cn("transition-transform", triggerAriaExpanded && "rotate-180")} />
      </button>
    </div>
  )
}

export { SplitButton, splitButtonClasses }
export type { SplitButtonProps }
