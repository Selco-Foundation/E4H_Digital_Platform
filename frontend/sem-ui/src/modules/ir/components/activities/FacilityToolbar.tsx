import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Button, SearchInput, cn } from "@/ui";
import { useEffect, useState, type ReactNode } from "react";

interface FacilityToolbarProps {
  /** The filter button, on the left. */
  filters: ReactNode;
  /** Facility name currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
  /** Ticked rows; ignored when `allSelected`. */
  selectedCount: number;
  /** The header checkbox: every match of the search and filters, on every page. */
  allSelected: boolean;
  onApprove: () => void;
  isApproving: boolean;
  canClear: boolean;
  onClearAll: () => void;
}

/** The card above the worklist: filters, facility search, Approve Selected and "clear all filters". */
export function FacilityToolbar({
  filters,
  search,
  onSearchChange,
  selectedCount,
  allSelected,
  onApprove,
  isApproving,
  canClear,
  onClearAll,
}: FacilityToolbarProps) {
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

  const hasSelection = allSelected || selectedCount > 0;
  const countSuffix = allSelected
    ? ` (${translateOr(t, "CORE_COMMON_ALL", "All")})`
    : selectedCount > 0
      ? ` (${selectedCount})`
      : "";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-neutral-25 px-4 py-[15px] shadow-default">
      {filters}
      <div className="flex flex-wrap items-center gap-3">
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
          wrapperClassName="w-[300px]"
        />
        <Button
          type="button"
          size="sm"
          disabled={isApproving || !hasSelection}
          onClick={onApprove}
          // A fixed minimum width, so the count appearing doesn't push the search box.
          className="min-w-[180px] tabular-nums"
        >
          {translateOr(t, "QC_APPROVE_SELECTED", "Approve Selected")}
          {countSuffix}
        </Button>
        <button
          type="button"
          onClick={onClearAll}
          disabled={!canClear}
          className={cn(
            "cursor-pointer text-body-11 whitespace-nowrap",
            canClear ? "text-primary-500 hover:underline" : "cursor-default text-neutral-400",
          )}
        >
          {translateOr(t, "QC_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
      </div>
    </div>
  );
}
