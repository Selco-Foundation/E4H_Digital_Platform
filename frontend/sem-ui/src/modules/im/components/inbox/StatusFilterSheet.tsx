import { translateOr, useTranslate } from "@/shared";
import { Checkbox, Sheet, SheetTrigger, cn } from "@/ui";
import { ChevronDown, Filter } from "lucide-react";
import { useState } from "react";
import type { CheckboxDropdownOption } from "../common/CheckboxDropdown";
import { OptionText, optionTitle } from "../common/OptionText";
import { FilterSheetContent, SHEET_CHECKBOX_CLASS, SHEET_OPTION_ROW } from "./FilterSheetContent";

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
            "inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md border border-primary-500 px-1 text-primary-500",
            selected.length ? "bg-primary-50" : "bg-neutral-25",
          )}
        >
          <Filter className="size-4" aria-hidden="true" />
          <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
          <ChevronDown className="size-4" aria-hidden="true" />
        </button>
      </SheetTrigger>
      <FilterSheetContent
        title={title}
        description={translateOr(t, "IM_FILTER_BY_STATUS_DESC", "Pick the statuses to show")}
        // The design's 258px, about a third of a phone screen; the list scrolls inside.
        heightClass="h-[258px]"
        onClear={() => apply([])}
        onApply={() => apply(draft)}
      >
        <ul className="h-full overflow-y-auto px-4">
          {options.map((option) => (
            <li key={option.value}>
              <label className={cn(SHEET_OPTION_ROW, "cursor-pointer")} title={optionTitle(option.label, option.count)}>
                <Checkbox
                  checked={draft.includes(option.value)}
                  onCheckedChange={(checked) =>
                    setDraft((current) =>
                      checked === true ? [...current, option.value] : current.filter((code) => code !== option.value),
                    )
                  }
                  className={SHEET_CHECKBOX_CLASS}
                />
                <OptionText label={option.label} count={option.count} />
              </label>
            </li>
          ))}
        </ul>
      </FilterSheetContent>
    </Sheet>
  );
}
