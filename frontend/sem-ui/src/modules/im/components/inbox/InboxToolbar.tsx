import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Button, SearchInput, cn } from "@/ui";
import { useEffect, useState, type ReactNode } from "react";
import { CheckboxDropdown, type CheckboxDropdownOption } from "../common/CheckboxDropdown";
import { StatusFilterSheet } from "./StatusFilterSheet";

interface InboxToolbarProps {
  /** Ticket number currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
  statusOptions: CheckboxDropdownOption[];
  selectedStatusCodes: string[];
  onStatusChange: (codes: string[]) => void;
  canClear: boolean;
  onClearAll: () => void;
  /**
   * Replaces the Status-only filter (phone sheet and desktop dropdown) with a fuller filter control
   * that handles both screen sizes itself. Facility users leave it out.
   */
  filters?: ReactNode;
}

/** The filter card above the ticket list: ticket-number search, the filters, "clear all filters". */
export function InboxToolbar({
  search,
  onSearchChange,
  statusOptions,
  selectedStatusCodes,
  onStatusChange,
  canClear,
  onClearAll,
  filters,
}: InboxToolbarProps) {
  const { t } = useTranslate();
  const [draft, setDraft] = useState(search);
  const debouncedDraft = useDebouncedValue(draft.trim(), 400);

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
    // Phones: search and a funnel button on the page (mobile frames); desktop: the filter card.
    <div className="flex items-center gap-3 md:justify-between md:rounded-xl md:border-[0.5px] md:border-neutral-200 md:bg-neutral-25 md:p-4 md:shadow-xs">
      <SearchInput
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={translateOr(t, "IM_SEARCH_BY_TICKET_NUMBER", "Search by ticket number")}
        aria-label={translateOr(t, "IM_SEARCH_BY_TICKET_NUMBER", "Search by ticket number")}
        wrapperClassName="w-full md:max-w-[360px]"
      />

      {filters ? null : (
        <div className="md:hidden">
          <StatusFilterSheet options={statusOptions} selected={selectedStatusCodes} onChange={onStatusChange} />
        </div>
      )}

      {/* Rendered once: a `filters` control splits itself between phone and desktop. */}
      <div className={cn("items-center justify-between gap-3", filters ? "flex" : "hidden md:flex")}>
        {filters ?? (
          <CheckboxDropdown
            label={translateOr(t, "IM_FILTER_STATUS", "Status")}
            options={statusOptions}
            selected={selectedStatusCodes}
            onChange={onStatusChange}
          />
        )}
        {/* Small Tertiary button; the filter card's disabled label is Neutral_400 (the screen design). */}
        <Button
          type="button"
          variant="link"
          size="sm"
          onClick={onClearAll}
          disabled={!canClear}
          className="hidden disabled:text-neutral-400 md:inline-flex"
        >
          {translateOr(t, "IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </Button>
      </div>
    </div>
  );
}
