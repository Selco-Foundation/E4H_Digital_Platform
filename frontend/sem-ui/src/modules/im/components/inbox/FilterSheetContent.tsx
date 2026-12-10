import { translateOr, useTranslate } from "@/shared";
import { Button, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, cn } from "@/ui";
import { Dialog as SheetPrimitive } from "radix-ui";
import type { ReactNode } from "react";
import { CHECKBOX_CLASS } from "../common/control-styles";

/** The phone design's checkbox: 14px, solid blue when ticked. */
export const SHEET_CHECKBOX_CLASS = cn(CHECKBOX_CLASS, "size-3.5");

/** A filter option's row: one line, cut with "…", so every row is the same height. */
export const SHEET_OPTION_ROW = "flex h-[33px] items-center gap-2 text-body-9 text-neutral-950";

interface FilterSheetContentProps {
  title: string;
  description: string;
  /** Fixed sheet height, so it never changes size with the options or the tab picked. */
  heightClass: string;
  /** Controls between the title and the list (the category tabs). */
  top?: ReactNode;
  children: ReactNode;
  onClear: () => void;
  clearDisabled?: boolean;
  onApply: () => void;
}

/**
 * The phone filter sheet from the mobile design: a fixed height, 20px top corners and no border, an
 * 80px dark handle, a 16px title, the options scrolling in the middle, and 32px Clear / Apply
 * filters buttons. The page behind is blurred as well as dimmed.
 */
export function FilterSheetContent({
  title,
  description,
  heightClass,
  top,
  children,
  onClear,
  clearDisabled,
  onApply,
}: FilterSheetContentProps) {
  const { t } = useTranslate();

  return (
    <>
      {/* The shared sheet only dims; this blurs the page under that dimming (below the sheet's z-50). */}
      <SheetPrimitive.Portal>
        <SheetPrimitive.Overlay className="fixed inset-0 z-40 backdrop-blur-[2px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      </SheetPrimitive.Portal>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className={cn("gap-0 rounded-t-[20px] border-0 bg-neutral-25 pb-6", heightClass)}
      >
        <div className="mx-auto mt-2 h-1 w-20 shrink-0 rounded-full bg-neutral-600" aria-hidden="true" />
        <SheetHeader className="shrink-0 gap-0 px-4 pt-8 pb-2">
          <SheetTitle className="text-body-8 text-neutral-950">{title}</SheetTitle>
          <SheetDescription className="sr-only">{description}</SheetDescription>
        </SheetHeader>
        {top}
        <div className="min-h-0 flex-1">{children}</div>
        <SheetFooter className="mt-0 shrink-0 flex-row gap-3 border-t border-neutral-200 px-4 pt-4 pb-0">
          <Button
            type="button"
            variant="outline"
            className="h-8 flex-1 text-body-10"
            disabled={clearDisabled}
            onClick={onClear}
          >
            {translateOr(t, "IM_CLEAR", "Clear")}
          </Button>
          <Button type="button" className="h-8 flex-1 text-body-10" onClick={onApply}>
            {translateOr(t, "IM_APPLY_FILTERS", "Apply filters")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </>
  );
}
