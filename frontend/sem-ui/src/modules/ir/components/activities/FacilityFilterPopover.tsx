import { translateOr, useTranslate } from "@/shared";
import { Checkbox, Popover, PopoverContent, PopoverTrigger, SearchInput, cn } from "@/ui";
import { ChevronDown, Filter } from "lucide-react";
import { useState } from "react";
import { CHECKBOX_CLASS } from "./control-styles";

export interface FacilityFilterOption {
  code: string;
  label: string;
}

export type FacilityFilterKey = "district" | "block" | "status";

export type FacilityFilters = Record<FacilityFilterKey, string[]>;

interface FacilityFilterPopoverProps {
  districtOptions: FacilityFilterOption[];
  blockOptions: FacilityFilterOption[];
  statusOptions: FacilityFilterOption[];
  filters: FacilityFilters;
  onChange: (key: FacilityFilterKey, codes: string[]) => void;
}

/**
 * One "Filters" button that opens the categories on the left and the chosen one's options on the
 * right: District → Block, and Status. Every tick applies at once.
 */
export function FacilityFilterPopover({
  districtOptions,
  blockOptions,
  statusOptions,
  filters,
  onChange,
}: FacilityFilterPopoverProps) {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<FacilityFilterKey>("district");
  const [query, setQuery] = useState("");

  const categories: Array<{
    key: FacilityFilterKey;
    label: string;
    options: FacilityFilterOption[];
    emptyHint?: string;
  }> = [
    { key: "district", label: translateOr(t, "CS_DISTRICT", "District"), options: districtOptions },
    {
      key: "block",
      label: translateOr(t, "CS_BLOCK", "Block"),
      options: blockOptions,
      emptyHint: filters.district.length
        ? undefined
        : translateOr(t, "QC_FILTER_SELECT_DISTRICT_FIRST", "Select a district first"),
    },
    { key: "status", label: translateOr(t, "CORE_COMMON_STATUS", "Status"), options: statusOptions },
  ];

  const active = categories.find((category) => category.key === activeKey) ?? categories[0];
  const selected = filters[active.key];
  const appliedCount = categories.filter((category) => filters[category.key].length).length;
  const buttonLabel = translateOr(t, "QC_FILTERS", "Filters");
  const searchLabel = translateOr(t, "CORE_COMMON_SEARCH", "Search");

  const toggle = (code: string, checked: boolean) => {
    onChange(active.key, checked ? [...selected, code] : selected.filter((value) => value !== code));
  };

  const search = query.trim().toLowerCase();
  const visible = active.options
    .filter((option) => !search || option.label.toLowerCase().includes(search))
    // Ticked options first, so a pick isn't lost further down a long list.
    .sort((a, b) => Number(selected.includes(b.code)) - Number(selected.includes(a.code)));

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex h-8 shrink-0 cursor-pointer items-center gap-2 rounded-md border border-primary-500 px-3 text-body-11 text-primary-500 outline-none focus-visible:ring-2 focus-visible:ring-primary-100",
            appliedCount || open ? "bg-primary-50" : "bg-neutral-25",
          )}
        >
          <Filter className="size-4" aria-hidden="true" />
          {appliedCount ? `${buttonLabel} (${appliedCount})` : buttonLabel}
          <span className="h-4 w-px bg-primary-500/40" aria-hidden="true" />
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      {/* Opens below the toolbar card: the card's 15px padding plus a 12px gap. */}
      <PopoverContent align="start" sideOffset={27} className="w-auto rounded-lg p-0 shadow-floating">
        <div className="flex">
          <nav className="w-52 shrink-0 border-r border-neutral-200 py-2" aria-label={buttonLabel}>
            {categories.map((category) => (
              <button
                key={category.key}
                type="button"
                aria-current={category.key === active.key ? "true" : undefined}
                onClick={() => {
                  setActiveKey(category.key);
                  setQuery("");
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between gap-2 border-l-2 px-4 py-2 text-left text-body-9",
                  category.key === active.key
                    ? "border-primary-500 bg-primary-50 text-primary-500"
                    : "border-transparent text-neutral-700 hover:text-neutral-950",
                )}
              >
                <span>{category.label}</span>
                {filters[category.key].length ? (
                  <span className="rounded-full bg-primary-500 px-1.5 text-body-12 text-neutral-25">
                    {filters[category.key].length}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
          <div className="w-72 shrink-0 space-y-3 p-3">
            <SearchInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchLabel}
              aria-label={`${searchLabel} ${active.label}`}
            />
            {/* A fixed height, so the box is the same size for every category. */}
            <div className="h-60 overflow-y-auto pr-1 [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]">
              {visible.length ? (
                <ul className="space-y-1">
                  {visible.map((option) => (
                    <li key={option.code}>
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-body-9 text-neutral-950 hover:bg-primary-50">
                        <Checkbox
                          checked={selected.includes(option.code)}
                          onCheckedChange={(checked) => toggle(option.code, checked === true)}
                          className={CHECKBOX_CLASS}
                        />
                        <span className="min-w-0 truncate" title={option.label}>
                          {option.label}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-2 py-1.5 text-body-9 text-neutral-500">
                  {(!search && active.emptyHint) || translateOr(t, "QC_FILTER_NO_OPTIONS", "No options found")}
                </p>
              )}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
