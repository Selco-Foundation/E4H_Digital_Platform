import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Checkbox,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  cn,
} from "@/ui";
import { ChevronDown, Filter } from "lucide-react";
import { useState } from "react";
import type { CheckboxDropdownOption } from "../common/CheckboxDropdown";
import { CHECKBOX_CLASS } from "../common/control-styles";

interface StatusFilterSheetProps {
  options: ReadonlyArray<CheckboxDropdownOption>;
  selected: ReadonlyArray<string>;
  onChange: (selected: string[]) => void;
}

/** Mobile Status filter: a funnel button that opens "Filter by Status" from the bottom; ticks apply on "Apply filters". */
export function StatusFilterSheet({ options, selected, onChange }: StatusFilterSheetProps) {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const title = translateOr(t, "IM_FILTER_BY_STATUS", "Filter by Status");

  const apply = (codes: string[]) => {
    onChange(codes);
    setOpen(false);
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        // Start from what is applied each time it opens.
        if (next) setDraft([...selected]);
        setOpen(next);
      }}
    >
      <SheetTrigger asChild>
        <button
          type="button"
          aria-label={title}
          className={cn(
            "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-primary-500 px-2 text-primary-500",
            selected.length ? "bg-primary-50" : "bg-neutral-25",
          )}
        >
          <Filter className="size-4" aria-hidden="true" />
          <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </SheetTrigger>
      <SheetContent side="bottom" showCloseButton={false} className="gap-0 rounded-t-2xl bg-neutral-25 pb-6">
        <div className="mx-auto mt-3 h-1 w-16 rounded-full bg-neutral-300" aria-hidden="true" />
        <SheetHeader className="px-4 pt-4 pb-2">
          <SheetTitle className="text-body-11 text-neutral-950">{title}</SheetTitle>
          <SheetDescription className="sr-only">
            {translateOr(t, "IM_FILTER_BY_STATUS_DESC", "Pick the statuses to show")}
          </SheetDescription>
        </SheetHeader>
        <ul className="max-h-[50vh] overflow-y-auto px-4">
          {options.map((option) => (
            <li key={option.value}>
              <label className="flex cursor-pointer items-center gap-2 py-2 text-body-9 text-neutral-950">
                <Checkbox
                  checked={draft.includes(option.value)}
                  onCheckedChange={(checked) =>
                    setDraft((current) =>
                      checked === true ? [...current, option.value] : current.filter((code) => code !== option.value),
                    )
                  }
                  className={CHECKBOX_CLASS}
                />
                {option.label}
              </label>
            </li>
          ))}
        </ul>
        <SheetFooter className="mt-4 flex-row gap-3 border-t border-neutral-200 px-4 pt-4 pb-0">
          <Button type="button" variant="outline" className="h-10 flex-1" onClick={() => apply([])}>
            {translateOr(t, "IM_CLEAR", "Clear")}
          </Button>
          <Button type="button" className="h-10 flex-1" onClick={() => apply(draft)}>
            {translateOr(t, "IM_APPLY_FILTERS", "Apply filters")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
