import { translateOr, useTranslate } from "@/shared";
import { FilterPanel } from "@/ui/components/filter-panel";
import { Popover, PopoverTrigger } from "@/ui/components/ui/popover";
import { cn } from "@/ui/lib/utils";
import { ChevronDown, Filter } from "lucide-react";
import { useState } from "react";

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
      {/* Opens below the toolbar card (its 16px padding plus a 12px gap), lined up with its right side. */}
      <FilterPanel
        label={buttonLabel}
        categories={categories.map((category) => ({
          key: category.key,
          label: category.label,
          selectedCount: filters[category.key].length,
        }))}
        activeKey={active.key}
        onActiveChange={(key) => {
          setActiveKey(key as FacilityFilterKey);
          setQuery("");
        }}
        query={query}
        onQueryChange={setQuery}
        searchPlaceholder={searchLabel}
        searchLabel={`${searchLabel} ${active.label}`}
        options={visible.map((option) => ({ value: option.code, label: option.label, title: option.label }))}
        selected={selected}
        onToggle={toggle}
        emptyText={(!search && active.emptyHint) || translateOr(t, "QC_FILTER_NO_OPTIONS", "No options found")}
        align="end"
        sideOffset={28}
      />
    </Popover>
  );
}
