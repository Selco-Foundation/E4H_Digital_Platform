import { translateOr, useTranslate } from "@/shared";
import { cn, FilterPanel, Popover, PopoverTrigger } from "@/ui";
import { ChevronDown, Filter } from "lucide-react";
import { useState } from "react";
import type { AssessmentFilterKey } from "../../types/assessment-details";

export interface AssessmentFilterOption {
  code: string;
  label: string;
}

/** `K` is the list's filter keys: the assessment facility list's by default; other PM lists pass their own. */
export interface AssessmentFilterCategory<K extends string = AssessmentFilterKey> {
  key: K;
  label: string;
  options: AssessmentFilterOption[];
  /** Shown instead of "No options found" while nothing is picked in the category it depends on. */
  emptyHint?: string;
}

interface AssessmentFilterPopoverProps<K extends string> {
  categories: AssessmentFilterCategory<K>[];
  filters: Record<K, string[]>;
  onChange: (key: K, codes: string[]) => void;
}

/**
 * The facility list's "Filters" button, as the installation lists' one: the categories on the left
 * and the chosen one's options on the right. Every tick applies at once.
 */
export function AssessmentFilterPopover<K extends string = AssessmentFilterKey>({
  categories,
  filters,
  onChange,
}: AssessmentFilterPopoverProps<K>) {
  const { t } = useTranslate();
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<K | undefined>(categories[0]?.key);
  const [query, setQuery] = useState("");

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
          setActiveKey(key as K);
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
