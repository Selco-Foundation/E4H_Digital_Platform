import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { SearchInput } from "@/ui/components/search-input";
import { Button } from "@/ui/components/ui/button";
import { useEffect, useState, type ReactNode } from "react";

interface FacilityToolbarProps {
  /** The filter button, on the right beside "clear all filters". */
  filters: ReactNode;
  /** Facility name currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
  canClear: boolean;
  onClearAll: () => void;
}

/**
 * The filter card above the worklist, as the design's: the search on the left; the filters and
 * "clear all filters" on the right, 12px apart. Approving the ticked rows sits under the table.
 */
export function FacilityToolbar({ filters, search, onSearchChange, canClear, onClearAll }: FacilityToolbarProps) {
  const { t } = useTranslate();
  const [draft, setDraft] = useState(search);
  const debouncedDraft = useDebouncedValue(draft.trim(), 500);
  const searchLabel = translateOr(t, "QC_SEARCH_HEALTH_FACILITIES", "Search Facilities");

  // Follow outside changes (clear all, back/forward) without fighting the user's typing.
  useEffect(() => {
    setDraft(search);
  }, [search]);

  useEffect(() => {
    if (debouncedDraft !== search) {
      onSearchChange(debouncedDraft);
    }
    // Only a settled draft should search; `search` catching up must not re-trigger it.
  }, [debouncedDraft]);

  return (
    // The filter card: style guide shadow-xs, a 0.5px Neutral_200 border, 12px corners, 16px padding.
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-[0.5px] border-neutral-200 bg-neutral-25 p-4 shadow-xs">
      <SearchInput
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && draft.trim() !== search) {
            onSearchChange(draft.trim());
          }
        }}
        placeholder={searchLabel}
        aria-label={searchLabel}
        wrapperClassName="w-full md:w-[360px]"
      />
      <div className="flex items-center gap-3">
        {filters}
        {/* Small Tertiary button; the filter card's disabled label is Neutral_400 (the screen design). */}
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={onClearAll}
          disabled={!canClear}
          className="disabled:text-neutral-400"
        >
          {translateOr(t, "QC_CLEAR_ALL_FILTERS", "clear all filters")}
        </Button>
      </div>
    </div>
  );
}
