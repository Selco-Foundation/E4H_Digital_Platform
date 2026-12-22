import { useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "@/ui/lib/utils";
import { SearchInput } from "./search-input";
import { Checkbox } from "./ui/checkbox";
import { PopoverContent } from "./ui/popover";

export interface FilterPanelCategory {
  key: string;
  label: string;
  /** How many of its options are ticked; shown beside the label when more than 0. */
  selectedCount?: number;
}

export interface FilterPanelOption {
  value: string;
  label: ReactNode;
  /** Tooltip for a label that may be cut short. */
  title?: string;
}

interface FilterPanelProps {
  /** Names the category list, e.g. "Filters". */
  label: string;
  categories: FilterPanelCategory[];
  activeKey: string;
  onActiveChange: (key: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  searchPlaceholder: string;
  /** The search box's accessible name, e.g. "Search District". */
  searchLabel: string;
  /** The active category's options, already filtered by `query` and sorted. */
  options: FilterPanelOption[];
  selected: string[];
  onToggle: (value: string, checked: boolean) => void;
  /** A lone choice picked for the user: shown ticked, can't be changed. */
  locked?: boolean;
  /**
   * One pick at a time (e.g. a boundary level): radios instead of checkboxes. Clicking the picked one
   * again clears it, so a level can be unpicked without clearing every filter.
   */
  single?: boolean;
  /** Shown when `options` is empty. */
  emptyText: string;
  align?: ComponentProps<typeof PopoverContent>["align"];
  sideOffset?: number;
}

/**
 * The style guide's "Filter" dropdown, as a Popover's content: categories on the left (4px 12px tabs,
 * 8px apart; the active one Primary_600 semibold with a 1.5px left bar, the rest Neutral_500 medium),
 * a divider, then a search and the active category's checkboxes (16px, 1.5px Primary_600 border,
 * 4px corners; 14px medium labels, 8px rows). White, 1px Neutral_200 border, 8px corners, floating
 * shadow. The list keeps one height, so the box stays the same size on every category.
 */
export function FilterPanel({
  label,
  categories,
  activeKey,
  onActiveChange,
  query,
  onQueryChange,
  searchPlaceholder,
  searchLabel,
  options,
  selected,
  onToggle,
  locked = false,
  single = false,
  emptyText,
  align = "end",
  sideOffset,
}: FilterPanelProps) {
  const radioName = useId();

  return (
    <PopoverContent
      align={align}
      sideOffset={sideOffset}
      className="flex w-auto gap-2 rounded-lg border border-neutral-200 bg-neutral-25 p-0 shadow-floating"
    >
      <nav className="flex min-w-[147px] flex-col gap-2 p-4" aria-label={label}>
        {categories.map((category) => {
          const active = category.key === activeKey;
          return (
            <button
              key={category.key}
              type="button"
              aria-current={active ? "true" : undefined}
              onClick={() => onActiveChange(category.key)}
              className={cn(
                "flex cursor-pointer items-center border-l-[1.5px] bg-neutral-25 px-3 py-1 text-left whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-primary-100",
                active ? "border-primary-600 text-body-11 text-primary-600" : "border-transparent text-body-10 text-neutral-500",
              )}
            >
              {category.label}
              {category.selectedCount ? ` (${category.selectedCount})` : ""}
            </button>
          );
        })}
      </nav>
      <div className="flex gap-4">
        <span className="w-px self-stretch bg-neutral-200" aria-hidden="true" />
        <div className="flex w-[246px] flex-col gap-2 py-4 pr-4 box-content">
          <SearchInput
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchLabel}
            // The filter's search bar: Neutral_300 icon and placeholder.
            className="placeholder:text-neutral-300"
            iconClassName="text-neutral-300"
          />
          {/* 174px: the design's 246px box less its padding, search and gap. */}
          <div className="h-[174px] overflow-y-auto pr-1 [scrollbar-color:var(--color-neutral-300)_transparent] [scrollbar-width:thin]">
            {options.length ? (
              <ul>
                {options.map((option) => (
                  <li key={option.value}>
                    <label
                      title={option.title}
                      className={cn(
                        "flex items-center gap-2 py-2 text-body-10 text-neutral-950",
                        locked ? "cursor-default" : "cursor-pointer",
                      )}
                    >
                      {single ? (
                        <input
                          type="radio"
                          name={`${radioName}-${activeKey}`}
                          value={option.value}
                          checked={selected.includes(option.value)}
                          onChange={() => onToggle(option.value, true)}
                          onClick={() => {
                            if (selected.includes(option.value)) onToggle(option.value, false);
                          }}
                          disabled={locked}
                          className="sem-radio shrink-0"
                        />
                      ) : (
                        <Checkbox
                          checked={selected.includes(option.value)}
                          onCheckedChange={(checked) => onToggle(option.value, checked === true)}
                          disabled={locked}
                          className="size-4 rounded-[4px] border-[1.5px] border-primary-600 data-[state=checked]:border-primary-600 data-[state=checked]:bg-primary-600 [&_svg]:size-3"
                        />
                      )}
                      {typeof option.label === "string" ? (
                        <span className="min-w-0 truncate">{option.label}</span>
                      ) : (
                        option.label
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-2 text-body-9 text-neutral-500">{emptyText}</p>
            )}
          </div>
        </div>
      </div>
    </PopoverContent>
  );
}
