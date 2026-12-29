import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { useEffect, useState, type ReactNode } from "react";
import { SearchInput } from "./search-input";
import { Button } from "./ui/button";

interface FilterBarProps {
  /** Names the search box for screen readers; it isn't shown. */
  searchLabel: string;
  searchPlaceholder: string;
  /** The text currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
  /** The pause after typing before the search runs. */
  debounceMs: number;
  /** Enter searches at once instead of waiting for the pause. */
  searchOnEnter?: boolean;
  /** Whether a filter other than the search is set. */
  hasFilter: boolean;
  onClear: () => void;
  /** The filters beside the search. */
  children: ReactNode;
}

/** The filter card above a table, as im's inbox: a search that runs once typing pauses, the filters, and clear. */
export function FilterBar({
  searchLabel,
  searchPlaceholder,
  search,
  onSearchChange,
  debounceMs,
  searchOnEnter,
  hasFilter,
  onClear,
  children,
}: FilterBarProps) {
  const { t } = useTranslate();
  const [draft, setDraft] = useState(search);
  const settledDraft = useDebouncedValue(draft.trim(), debounceMs);

  // Follow outside changes (back/forward) without fighting the user's typing.
  useEffect(() => {
    setDraft((current) => (current.trim() === search ? current : search));
  }, [search]);

  useEffect(() => {
    if (settledDraft !== search) {
      onSearchChange(settledDraft);
    }
    // Only a settled draft should search; `search` catching up must not re-trigger it.
  }, [settledDraft]);

  return (
    // Phones: just the search and the filters on the page; desktop: the filter card.
    <div className="flex items-center gap-3 md:justify-between md:rounded-xl md:border md:border-neutral-200 md:bg-neutral-25 md:p-4 md:shadow-default">
      <SearchInput
        type="search"
        aria-label={searchLabel}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={
          searchOnEnter
            ? (event) => {
                if (event.key === "Enter" && draft.trim() !== search) {
                  onSearchChange(draft.trim());
                }
              }
            : undefined
        }
        placeholder={searchPlaceholder}
        wrapperClassName="w-full md:max-w-[360px]"
      />
      <div className="flex shrink-0 items-center gap-6">
        {children}
        <Button
          type="button"
          variant="link"
          size="sm"
          className="px-0 max-md:hidden"
          disabled={!draft.trim() && !hasFilter}
          onClick={() => {
            setDraft("");
            onClear();
          }}
        >
          {translateOr(t, "CORE_COMMON_CLEAR_ALL_FILTERS", "clear all filters")}
        </Button>
      </div>
    </div>
  );
}
