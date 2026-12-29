import { translateOr, useTranslate } from "@/shared";
import { useId, useState } from "react";
import { cn } from "../lib/utils";
import { CHECKBOX_CLASS, type CheckboxDropdownOption } from "./checkbox-dropdown";
import { FilterButton } from "./filter-button";
import { FilterSheetContent, SHEET_CHECKBOX_CLASS, SHEET_OPTION_ROW } from "./filter-sheet-content";
import { OptionText, optionTitle } from "./option-text";
import { SearchInput } from "./search-input";
import { Checkbox } from "./ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { Sheet, SheetTrigger } from "./ui/sheet";

export interface FilterCategory<TKey extends string> {
  key: TKey;
  label: string;
  options: CheckboxDropdownOption[];
  selected: string[];
  /** One pick at a time: picking another replaces it. */
  single?: boolean;
  /** The pick is made for the user and can't be changed. */
  locked?: boolean;
  /** Shown instead of "No options found" while the level above is still unpicked. */
  emptyHint?: string;
}

export interface FilterPopoverLabels {
  button: string;
  /** What the filters are for, for screen readers. */
  description: string;
  search: string;
  noOptions: string;
  clear: string;
  apply: string;
}

interface FilterPopoverProps<TKey extends string> {
  /** The first one is open to begin with. */
  categories: FilterCategory<TKey>[];
  onChange: (key: TKey, codes: string[]) => void;
  /** The number of filters set, shown on the button. */
  appliedCount: number;
  canClear: boolean;
  onClearAll: () => void;
  /** Texts to use instead of the common ones. */
  labels?: Partial<FilterPopoverLabels>;
}

/**
 * One "Filters" button that opens the categories on the left and the chosen one's options on the
 * right (Livelihood's inbox filter). Phones get the same in a bottom sheet. Every tick applies at once.
 */
export function FilterPopover<TKey extends string>({
  categories,
  onChange,
  appliedCount,
  canClear,
  onClearAll,
  labels,
}: FilterPopoverProps<TKey>) {
  const { t } = useTranslate();
  // Separate open states: the popover portals to <body> even while its trigger is hidden, so one
  // shared flag would open both overlays at once and each would dismiss the other.
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<TKey>(categories[0].key);
  const [query, setQuery] = useState("");
  const radioName = useId();

  const text: FilterPopoverLabels = {
    button: translateOr(t, "CORE_COMMON_FILTER", "Filter"),
    description: translateOr(t, "CORE_COMMON_FILTER", "Filter"),
    search: translateOr(t, "ES_COMMON_SEARCH", "Search"),
    noOptions: translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found"),
    clear: translateOr(t, "CORE_COMMON_CLEAR", "Clear"),
    apply: translateOr(t, "ES_COMMON_APPLY", "Apply"),
    ...labels,
  };
  const active = categories.find((category) => category.key === activeKey) ?? categories[0];

  const toggle = (category: FilterCategory<TKey>, value: string, checked: boolean) => {
    if (category.single) {
      onChange(category.key, checked ? [value] : []);
    } else {
      onChange(
        category.key,
        checked ? [...category.selected, value] : category.selected.filter((code) => code !== value),
      );
    }
  };

  const openCategory = (key: TKey) => {
    setActiveKey(key);
    setQuery("");
  };

  const onOpenChange = (setOpen: (open: boolean) => void) => (open: boolean) => {
    setOpen(open);
    if (open) setQuery("");
  };

  const search = query.trim().toLowerCase();
  const visible = active.options
    .filter((option) => !search || option.label.toLowerCase().includes(search))
    // Ticked options first, so a pick isn't lost further down a long list.
    .sort((a, b) => Number(active.selected.includes(b.value)) - Number(active.selected.includes(a.value)));

  // Phones: the sheet has a fixed height, so the list takes the space left and scrolls; rows are one
  // line each. Desktop: a fixed 240px box.
  const optionList = (phone: boolean) => (
    <div className={phone ? "flex h-full flex-col gap-3 px-4 pt-4" : "space-y-3"}>
      <SearchInput
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={text.search}
        aria-label={`${text.search} ${active.label}`}
        wrapperClassName="shrink-0"
      />
      {/* A fixed height, so the box is the same size for every category, short list or long. */}
      <div
        className={cn(
          "overflow-y-auto pr-1 [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]",
          phone ? "min-h-0 flex-1" : "h-60",
        )}
      >
        {visible.length ? (
          <ul className="space-y-1">
            {visible.map((option) => (
              <li key={option.value}>
                <label
                  title={optionTitle(option.label, option.count)}
                  className={cn(
                    "rounded-md px-2",
                    phone ? SHEET_OPTION_ROW : "flex items-center gap-2 py-1.5 text-body-9 text-neutral-950",
                    active.locked ? "cursor-default" : "cursor-pointer hover:bg-primary-50",
                  )}
                >
                  {active.single ? (
                    // One pick, so a radio. Clicking the picked one again still clears it, as the
                    // checkbox did, so a level can be unpicked without clearing every filter.
                    <input
                      type="radio"
                      name={`${radioName}-${phone ? "sheet" : "popover"}-${active.key}`}
                      value={option.value}
                      checked={active.selected.includes(option.value)}
                      onChange={() => toggle(active, option.value, true)}
                      onClick={() => {
                        if (active.selected.includes(option.value)) toggle(active, option.value, false);
                      }}
                      disabled={active.locked}
                      className="sem-radio"
                    />
                  ) : (
                    <Checkbox
                      checked={active.selected.includes(option.value)}
                      onCheckedChange={(checked) => toggle(active, option.value, checked === true)}
                      disabled={active.locked}
                      className={phone ? SHEET_CHECKBOX_CLASS : CHECKBOX_CLASS}
                    />
                  )}
                  <OptionText label={option.label} count={option.count} />
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-1.5 text-body-9 text-neutral-500">
            {(!search && active.emptyHint) ||
              text.noOptions}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div className="md:hidden">
        <Sheet open={mobileOpen} onOpenChange={onOpenChange(setMobileOpen)}>
          <SheetTrigger asChild>
            <FilterButton compact label={text.button} count={appliedCount} />
          </SheetTrigger>
          <FilterSheetContent
            title={text.button}
            description={text.description}
            // im's status sheet, 258px, plus the tabs (40px) and search (60px): the same list space, on every tab.
            heightClass="h-[358px]"
            top={
              <div className="flex shrink-0 gap-5 overflow-x-auto border-b border-neutral-200 px-4" role="tablist">
                {categories.map((category) => (
                  <button
                    key={category.key}
                    type="button"
                    role="tab"
                    aria-selected={category.key === active.key}
                    onClick={() => openCategory(category.key)}
                    className={cn(
                      "shrink-0 cursor-pointer border-b-2 py-2 text-body-10 whitespace-nowrap",
                      category.key === active.key
                        ? "border-primary-500 text-primary-500"
                        : "border-transparent text-neutral-500",
                    )}
                  >
                    {category.label}
                    {category.selected.length && !category.locked ? ` (${category.selected.length})` : ""}
                  </button>
                ))}
              </div>
            }
            clearLabel={text.clear}
            applyLabel={text.apply}
            clearDisabled={!canClear}
            onClear={() => {
              onClearAll();
              setMobileOpen(false);
            }}
            onApply={() => setMobileOpen(false)}
          >
            {optionList(true)}
          </FilterSheetContent>
        </Sheet>
      </div>

      <div className="hidden md:block">
        <Popover open={desktopOpen} onOpenChange={onOpenChange(setDesktopOpen)}>
          <PopoverTrigger asChild>
            <FilterButton label={text.button} count={appliedCount} />
          </PopoverTrigger>
          {/* Opens below the filter card like the Status dropdown (the card's 16px plus a 12px
              gap). Right-aligned: it is wider than the space left of the button's right edge. */}
          <PopoverContent align="end" sideOffset={28} className="w-auto rounded-lg p-0 shadow-floating">
            <div className="flex">
              <nav className="w-52 shrink-0 border-r border-neutral-200 py-2" aria-label={text.button}>
                {categories.map((category) => (
                  <button
                    key={category.key}
                    type="button"
                    aria-current={category.key === active.key ? "true" : undefined}
                    onClick={() => openCategory(category.key)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-2 border-l-2 px-4 py-2 text-left text-body-9",
                      category.key === active.key
                        ? "border-primary-500 bg-primary-50 text-primary-500"
                        : "border-transparent text-neutral-700 hover:text-neutral-950",
                    )}
                  >
                    <span>{category.label}</span>
                    {category.selected.length && !category.locked ? (
                      <span className="rounded-full bg-primary-500 px-1.5 text-body-12 text-neutral-25">
                        {category.selected.length}
                      </span>
                    ) : null}
                  </button>
                ))}
              </nav>
              <div className="w-72 shrink-0 p-3">{optionList(false)}</div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
