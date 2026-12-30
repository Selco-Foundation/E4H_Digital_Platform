import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Checkbox, Popover, PopoverContent, PopoverTrigger, SearchInput, Sheet, SheetTrigger, cn } from "@/ui";
import { ChevronDown, Filter } from "lucide-react";
import { useState, type UIEvent } from "react";
import { useFacilityFilterOptions } from "../../hooks/use-facility-filter-options";
import { useInboxFilterOptions } from "../../hooks/use-inbox-filter-options";
import { CHECKBOX_CLASS } from "../common/control-styles";
import { OptionText, optionTitle } from "../common/OptionText";
import { FilterSheetContent, SHEET_CHECKBOX_CLASS, SHEET_OPTION_ROW } from "./FilterSheetContent";
import {
  facilityBoundaryCriteria,
  setGeographyFilter,
  splitCodes,
  type FilterOption,
  type InboxFilterKey,
} from "../../utils/inbox-filter-options";

interface InboxFilterPopoverProps {
  pgrQuery: Record<string, string> | undefined;
  statusOptions: FilterOption[];
  selectedStatusCodes: string[];
  onStatusChange: (codes: string[]) => void;
  /** A geography pick changed: the whole `pgrQuery` to apply. */
  onFilterChange: (pgrQuery: Record<string, string>) => void;
  canClear: boolean;
  onClearAll: () => void;
}

interface FilterCategory {
  key: InboxFilterKey;
  label: string;
  options: FilterOption[];
  selected: string[];
  /** A lone boundary is picked for the user and can't be changed. */
  locked?: boolean;
  /** The search box is answered by the server: only the ticked options are matched here. */
  remoteSearch?: boolean;
  /** Shown instead of "No options found", while loading or after a failure. */
  emptyText?: string;
}

/** How close to the bottom of the list the next page is asked for. */
const LOAD_MORE_WITHIN_PX = 48;

/** The filters counted on the button: everything in `pgrQuery` the popover controls. */
const COUNTED_KEYS: InboxFilterKey[] = ["state", "district", "block", "facility", "applicationStatus"];

/**
 * The inbox filters for everyone but facility users: one "Filters" button that opens the
 * categories on the left and the chosen one's options on the right (Livelihood's inbox filter):
 * State → District → Block → Facility, and Status. Phones get the same in a bottom sheet. Every
 * category takes several picks and every tick applies at once.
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
  // Separate open states: the popover portals to <body> even while its trigger is hidden, so one
  // shared flag would open both overlays at once and each would dismiss the other.
  const [desktopOpen, setDesktopOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<InboxFilterKey>("state");
  const [query, setQuery] = useState("");
  const facilitySearch = useDebouncedValue(activeKey === "facility" ? query.trim() : "");
  const facility = useFacilityFilterOptions({
    boundaryCriteria: facilityBoundaryCriteria(pgrQuery, options.grants),
    searchText: facilitySearch,
    enabled: (desktopOpen || mobileOpen) && activeKey === "facility",
  });

  const picked = (key: InboxFilterKey) => splitCodes(pgrQuery?.[key]);
  const loadingText = translateOr(t, "CORE_COMMON_LOADING", "Loading...");

  /** A boundary level; a lone option is shown as picked. */
  const boundaryCategory = (key: InboxFilterKey, label: string, levelOptions: FilterOption[]): FilterCategory => ({
    key,
    label,
    options: levelOptions,
    selected: levelOptions.length === 1 ? [levelOptions[0].value] : picked(key),
    locked: levelOptions.length === 1,
    emptyText: options.isLoading ? loadingText : undefined,
  });

  // Ticked facilities are listed even when their page hasn't been loaded.
  const loadedFacilities = new Set(facility.options.map((option) => option.value));
  const unloadedPicks = picked("facility")
    .filter((code) => !loadedFacilities.has(code))
    .map((code) => ({ value: code, label: translateOr(t, `Boundary_${code}`, code) }));
  const loneFacility = !facilitySearch && !facility.hasMore && facility.options.length === 1 && !unloadedPicks.length;
  let facilityEmptyText: string | undefined;
  if (facility.isLoading) {
    facilityEmptyText = loadingText;
  } else if (facility.isError) {
    facilityEmptyText = translateOr(t, "CS_COMMON_SOMETHING_WENT_WRONG", "Something went wrong. Please try again.");
  }

  const categories: FilterCategory[] = [
    boundaryCategory("state", translateOr(t, "CS_STATE", "State"), options.states),
    boundaryCategory("district", translateOr(t, "CS_DISTRICT", "District"), options.districts),
    boundaryCategory("block", translateOr(t, "CS_BLOCK", "Block"), options.blocks),
    {
      key: "facility",
      label: translateOr(t, "CS_HEALTH_CARE", "Facility"),
      options: [...unloadedPicks, ...facility.options],
      selected: loneFacility ? [facility.options[0].value] : picked("facility"),
      locked: loneFacility,
      remoteSearch: true,
      emptyText: facilityEmptyText,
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
    const codes = checked
      ? [...category.selected, value]
      : category.selected.filter((code) => code !== value);
    if (category.key === "applicationStatus") {
      onStatusChange(codes);
    } else {
      onFilterChange(setGeographyFilter(pgrQuery, category.key, codes, options.hierarchy));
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
    .filter(
      (option) =>
        !search ||
        (active.remoteSearch && !active.selected.includes(option.value)) ||
        option.label.toLowerCase().includes(search),
    )
    // Ticked options first, so a pick isn't lost further down a long list.
    .sort((a, b) => Number(active.selected.includes(b.value)) - Number(active.selected.includes(a.value)));

  const onListScroll = ({ currentTarget }: UIEvent<HTMLDivElement>) => {
    const remaining = currentTarget.scrollHeight - currentTarget.scrollTop - currentTarget.clientHeight;
    if (active.key === "facility" && remaining < LOAD_MORE_WITHIN_PX) facility.loadMore();
  };

  // Phones: the sheet has a fixed height, so the list takes the space left and scrolls; rows are one
  // line each. Desktop: a fixed 240px box.
  const optionList = (phone: boolean) => (
    <div className={phone ? "flex h-full flex-col gap-3 px-4 pt-4" : "space-y-3"}>
      <SearchInput
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={translateOr(t, "IM_SEARCH", "Search")}
        aria-label={`${translateOr(t, "IM_SEARCH", "Search")} ${active.label}`}
        wrapperClassName="shrink-0"
      />
      {/* A fixed height, so the box is the same size for every category, short list or long. */}
      <div
        className={cn(
          "overflow-y-auto pr-1 [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]",
          phone ? "min-h-0 flex-1" : "h-60",
        )}
        onScroll={onListScroll}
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
                  <Checkbox
                    checked={active.selected.includes(option.value)}
                    onCheckedChange={(checked) => toggle(active, option.value, checked === true)}
                    disabled={active.locked}
                    className={phone ? SHEET_CHECKBOX_CLASS : CHECKBOX_CLASS}
                  />
                  <OptionText label={option.label} count={option.count} />
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2 py-1.5 text-body-9 text-neutral-500">
            {active.emptyText ?? translateOr(t, "IM_FILTER_NO_OPTIONS", "No options found")}
          </p>
        )}
        {active.key === "facility" && facility.isLoadingMore ? (
          <p className="px-2 py-1.5 text-body-9 text-neutral-500">{loadingText}</p>
        ) : null}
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
            <button type="button" aria-label={buttonLabel} className={cn(triggerClass(mobileOpen), "h-8 gap-1 px-1")}>
              <Filter className="size-4" aria-hidden="true" />
              {appliedCount ? <span className="text-body-12">{appliedCount}</span> : null}
              <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          </SheetTrigger>
          <FilterSheetContent
            title={buttonLabel}
            description={translateOr(t, "IM_FILTERS_DESC", "Pick what the ticket list shows")}
            // The status sheet's 258px plus the tabs (40px) and search (60px): the same list space, on every tab.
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
              <div className="w-72 shrink-0 p-3">{optionList(false)}</div>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}
