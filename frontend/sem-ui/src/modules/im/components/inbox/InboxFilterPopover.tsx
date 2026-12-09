import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  Checkbox,
  Input,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  cn,
} from "@/ui";
import { ChevronDown, Filter, Search } from "lucide-react";
import { useState } from "react";
import { useInboxFilterOptions } from "../../hooks/use-inbox-filter-options";
import { CHECKBOX_CLASS } from "../common/control-styles";
import { splitCodes, type FilterOption, type InboxFilterKey } from "../../utils/inbox-filter-options";

interface InboxFilterPopoverProps {
  pgrQuery: Record<string, string> | undefined;
  statusOptions: FilterOption[];
  selectedStatusCodes: string[];
  onStatusChange: (codes: string[]) => void;
  onFilterChange: (key: InboxFilterKey, codes: string[]) => void;
  canClear: boolean;
  onClearAll: () => void;
}

interface FilterCategory {
  key: InboxFilterKey;
  label: string;
  options: FilterOption[];
  selected: string[];
  /** One pick at a time: picking another replaces it (micro-ui's dropdowns). */
  single?: boolean;
  /** A lone boundary is picked for the user and can't be changed. */
  locked?: boolean;
  /** Shown instead of "No options found" while the level above is still unpicked. */
  emptyHint?: string;
}

/** The filters counted on the button: everything in `pgrQuery` the popover controls. */
const COUNTED_KEYS: InboxFilterKey[] = ["state", "district", "block", "facility", "applicationStatus"];

/**
 * The inbox filters for everyone but facility users: one "Filters" button that opens the
 * categories on the left and the chosen one's options on the right (Livelihood's inbox filter):
 * State → District → Block → Facility, and Status. Phones get the same in a bottom sheet. Every
 * tick applies at once.
 */
export function InboxFilterPopover({
  pgrQuery,
  statusOptions,
  selectedStatusCodes,
  onStatusChange,
  onFilterChange,
  canClear,
  onClearAll,
}: InboxFilterPopoverProps) {
  const { t } = useTranslate();
  const options = useInboxFilterOptions(pgrQuery);
  const { state, district, block } = options.selectedBoundaries;
  // Separate open states: the popover portals to <body> even while its trigger is hidden, so one
  // shared flag would open both overlays at once and each would dismiss the other.
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<InboxFilterKey>("state");
  const [query, setQuery] = useState("");

  const picked = (key: InboxFilterKey) => splitCodes(pgrQuery?.[key]);
  const boundaryPick = (current: string | undefined) => (current ? [current] : []);

  const categories: FilterCategory[] = [
    {
      key: "state",
      label: translateOr(t, "CS_STATE", "State"),
      options: options.states,
      selected: boundaryPick(state),
      single: true,
      locked: options.states.length === 1,
    },
    {
      key: "district",
      label: translateOr(t, "CS_DISTRICT", "District"),
      options: options.districts,
      selected: boundaryPick(district),
      single: true,
      locked: options.districts.length === 1,
      emptyHint: state ? undefined : translateOr(t, "IM_FILTER_SELECT_STATE_FIRST", "Select a state first"),
    },
    {
      key: "block",
      label: translateOr(t, "CS_BLOCK", "Block"),
      options: options.blocks,
      selected: boundaryPick(block),
      single: true,
      locked: options.blocks.length === 1,
      emptyHint: district ? undefined : translateOr(t, "IM_FILTER_SELECT_DISTRICT_FIRST", "Select a district first"),
    },
    {
      key: "facility",
      label: translateOr(t, "CS_HEALTH_CARE", "Facility"),
      options: options.facilities,
      selected:
        options.facilities.length === 1 ? [options.facilities[0].value] : picked("facility"),
      locked: options.facilities.length === 1,
      emptyHint: block ? undefined : translateOr(t, "IM_FILTER_SELECT_BLOCK_FIRST", "Select a block first"),
    },
    {
      key: "applicationStatus",
      label: translateOr(t, "IM_FILTER_STATUS", "Status"),
      options: statusOptions,
      selected: selectedStatusCodes,
    },
  ];

  const active = categories.find((category) => category.key === activeKey) ?? categories[0];
  const appliedCount = COUNTED_KEYS.filter((key) => pgrQuery?.[key]).length;
  const buttonLabel = translateOr(t, "IM_FILTERS", "Filters");

  const toggle = (category: FilterCategory, value: string, checked: boolean) => {
    let codes: string[];
    if (category.single) {
      codes = checked ? [value] : [];
    } else {
      codes = checked
        ? [...category.selected, value]
        : category.selected.filter((code) => code !== value);
    }
    if (category.key === "applicationStatus") {
      onStatusChange(codes);
    } else {
      onFilterChange(category.key, codes);
    }
  };

  const openCategory = (key: InboxFilterKey) => {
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

  const optionList = (
    <div className="space-y-3">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={translateOr(t, "IM_SEARCH", "Search")}
          aria-label={`${translateOr(t, "IM_SEARCH", "Search")} ${active.label}`}
          className="h-8 rounded-md border-neutral-300 bg-neutral-25 pl-8 text-body-9 placeholder:text-neutral-400"
        />
      </div>
      {/* A fixed height, so the box is the same size for every category, short list or long. */}
      <div className="h-60 overflow-y-auto pr-1 [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]">
        {visible.length ? (
          <ul className="space-y-1">
            {visible.map((option) => (
              <li key={option.value}>
                <label
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-body-9 text-neutral-950",
                    active.locked ? "cursor-default" : "cursor-pointer hover:bg-primary-50",
                  )}
                >
                  <Checkbox
                    checked={active.selected.includes(option.value)}
                    onCheckedChange={(checked) => toggle(active, option.value, checked === true)}
                    disabled={active.locked}
                    className={CHECKBOX_CLASS}
                  />
                  {option.label}
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-1.5 text-body-9 text-neutral-500">
            {(!search && active.emptyHint) ||
              translateOr(t, "IM_FILTER_NO_OPTIONS", "No options found")}
          </p>
        )}
      </div>
    </div>
  );

  const triggerClass = (open: boolean) =>
    cn(
      "inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-md border border-primary-500 text-primary-500 outline-none focus-visible:ring-2 focus-visible:ring-primary-100",
      appliedCount || open ? "bg-primary-50" : "bg-neutral-25",
    );

  return (
    <>
      <div className="md:hidden">
        <Sheet open={mobileOpen} onOpenChange={onOpenChange(setMobileOpen)}>
          <SheetTrigger asChild>
            <button type="button" aria-label={buttonLabel} className={cn(triggerClass(mobileOpen), "h-9 gap-1.5 px-2")}>
              <Filter className="size-4" aria-hidden="true" />
              {appliedCount ? <span className="text-body-12">{appliedCount}</span> : null}
              <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" showCloseButton={false} className="max-h-[85dvh] gap-0 rounded-t-2xl bg-neutral-25 pb-6">
            <div className="mx-auto mt-3 h-1 w-16 rounded-full bg-neutral-300" aria-hidden="true" />
            <SheetHeader className="px-4 pt-4 pb-2">
              <SheetTitle className="text-body-11 text-neutral-950">{buttonLabel}</SheetTitle>
              <SheetDescription className="sr-only">
                {translateOr(t, "IM_FILTERS_DESC", "Pick what the ticket list shows")}
              </SheetDescription>
            </SheetHeader>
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
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4">{optionList}</div>
            <SheetFooter className="mt-4 flex-row gap-3 border-t border-neutral-200 px-4 pt-4 pb-0">
              <Button
                type="button"
                variant="outline"
                className="h-10 flex-1"
                disabled={!canClear}
                onClick={() => {
                  onClearAll();
                  setMobileOpen(false);
                }}
              >
                {translateOr(t, "IM_CLEAR", "Clear")}
              </Button>
              <Button type="button" className="h-10 flex-1" onClick={() => setMobileOpen(false)}>
                {translateOr(t, "IM_APPLY_FILTERS", "Apply filters")}
              </Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>

      <div className="hidden md:block">
        <Popover open={desktopOpen} onOpenChange={onOpenChange(setDesktopOpen)}>
          <PopoverTrigger asChild>
            <button type="button" className={cn(triggerClass(desktopOpen), "h-8 px-3 text-body-11")}>
              <Filter className="size-4" aria-hidden="true" />
              {appliedCount ? `${buttonLabel} (${appliedCount})` : buttonLabel}
              <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
              <ChevronDown
                className={cn("size-4 transition-transform", desktopOpen && "rotate-180")}
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>
          {/* Opens below the filter card like the Status dropdown (the card's 16px plus a 12px
              gap). Right-aligned: it is wider than the space left of the button's right edge. */}
          <PopoverContent align="end" sideOffset={28} className="w-auto rounded-lg p-0 shadow-floating">
            <div className="flex">
              <nav className="w-52 shrink-0 border-r border-neutral-200 py-2" aria-label={buttonLabel}>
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
              <div className="w-72 shrink-0 p-3">{optionList}</div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
