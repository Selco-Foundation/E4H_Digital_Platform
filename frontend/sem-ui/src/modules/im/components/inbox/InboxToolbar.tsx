import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Input, cn } from "@/ui";
import { Search } from "lucide-react";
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
    <div className="flex items-center gap-3 md:justify-between md:rounded-xl md:border md:border-neutral-200 md:bg-neutral-25 md:px-4 md:py-[15px] md:shadow-default">
      <div className="relative w-full md:max-w-[360px]">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-neutral-400"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={translateOr(t, "IM_SEARCH_BY_TICKET_NUMBER", "Search by ticket number")}
          aria-label={translateOr(t, "IM_SEARCH_BY_TICKET_NUMBER", "Search by ticket number")}
          className="h-9 rounded-md border-neutral-300 bg-neutral-25 pl-8 text-body-9 placeholder:text-neutral-400 md:h-8"
        />
      </div>

      {filters ? null : (
        <div className="md:hidden">
          <StatusFilterSheet options={statusOptions} selected={selectedStatusCodes} onChange={onStatusChange} />
        </div>
      )}

      {/* Rendered once: a `filters` control splits itself between phone and desktop. */}
      <div className={cn("items-center justify-between gap-6", filters ? "flex" : "hidden md:flex")}>
        {filters ?? (
          <CheckboxDropdown
            label={translateOr(t, "IM_FILTER_STATUS", "Status")}
            options={statusOptions}
            selected={selectedStatusCodes}
            onChange={onStatusChange}
          />
        )}
        <button
          type="button"
          onClick={onClearAll}
          disabled={!canClear}
          className={cn(
            "hidden cursor-pointer text-body-11 whitespace-nowrap md:block",
            canClear ? "text-primary-500 hover:underline" : "cursor-default text-neutral-400",
          )}
        >
          {translateOr(t, "IM_CLEAR_ALL_FILTERS", "clear all filters")}
        </button>
      </div>
    </div>
  );
}
