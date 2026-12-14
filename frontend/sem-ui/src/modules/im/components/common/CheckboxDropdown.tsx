import { Checkbox, Popover, PopoverContent, PopoverTrigger, cn } from "@/ui";
import { ChevronDown } from "lucide-react";
import { CHECKBOX_CLASS } from "./control-styles";
import { OptionText, optionTitle } from "./OptionText";

export interface CheckboxDropdownOption {
  value: string;
  label: string;
  /** Shown after the label, never cut off. */
  count?: number;
}

interface CheckboxDropdownProps {
  /** Shown in the closed control, with a count once something is picked. */
  label: string;
  options: ReadonlyArray<CheckboxDropdownOption>;
  selected: ReadonlyArray<string>;
  onChange: (selected: string[]) => void;
  emptyText?: string;
}

/** Figma's compact filter dropdown: a small select-style control that opens a checkbox list. */
export function CheckboxDropdown({
  label,
  options,
  selected,
  onChange,
  emptyText,
}: CheckboxDropdownProps) {
  const toggle = (value: string, checked: boolean) => {
    onChange(checked ? [...selected, value] : selected.filter((item) => item !== value));
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 min-w-[120px] cursor-pointer items-center justify-between gap-2 rounded-md border border-neutral-300 bg-neutral-25 px-3 text-body-9 outline-none focus-visible:border-primary-500 focus-visible:ring-2 focus-visible:ring-primary-100",
            selected.length ? "text-neutral-950" : "text-neutral-400",
          )}
        >
          <span className="truncate">
            {selected.length ? `${label} (${selected.length})` : label}
          </span>
          <ChevronDown className="size-4 shrink-0 text-neutral-400" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      {/* Figma: left-aligned to the button, 245px wide, opening just below the filter card (the
          card's 16px below the button plus a 12px gap). A fixed height, whatever the option count. */}
      <PopoverContent align="start" sideOffset={28} className="w-[245px] rounded-lg p-1 shadow-floating">
        {options.length ? (
          // A thin scrollbar without the browser's arrow buttons when the list is long.
          <ul className="h-72 overflow-y-auto [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]">
            {options.map((option) => (
              <li key={option.value}>
                {/* One line per option (the Figma's 37px rows); a long label ends in "…" (its count
                    stays) and shows in full on hover. */}
                <label
                  title={optionTitle(option.label, option.count)}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-body-9 text-neutral-950 hover:bg-primary-50"
                >
                  <Checkbox
                    checked={selected.includes(option.value)}
                    onCheckedChange={(checked) => toggle(option.value, checked === true)}
                    className={CHECKBOX_CLASS}
                  />
                  <OptionText label={option.label} count={option.count} />
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-2 text-body-9 text-neutral-500">{emptyText}</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
