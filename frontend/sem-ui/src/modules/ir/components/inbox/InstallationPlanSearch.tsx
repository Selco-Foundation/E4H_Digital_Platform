import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Button, SearchInput } from "@/ui";
import { useEffect, useState } from "react";

const SEARCH_DEBOUNCE_MS = 500;

interface InstallationPlanSearchProps {
  /** The plan name currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
}

/** The search card above the plan list: searches as the user types, once they pause. */
export function InstallationPlanSearch({ search, onSearchChange }: InstallationPlanSearchProps) {
  const { t } = useTranslate();
  const [draft, setDraft] = useState(search);
  const debouncedDraft = useDebouncedValue(draft.trim(), SEARCH_DEBOUNCE_MS);
  const label = translateOr(t, "QC_SEARCH_INSTALLATION_PLAN", "Search Installation Plan");

  // Follow outside changes (back/forward) without fighting the user's typing.
  useEffect(() => {
    setDraft(search);
  }, [search]);

  useEffect(() => {
    if (debouncedDraft !== search) {
      onSearchChange(debouncedDraft);
    }
    // Only a settled draft should search; `search` catching up must not re-trigger it.
  }, [debouncedDraft]);

  // Nothing to clear until something has been typed (or searched for, via the URL).
  const canClear = draft.trim() !== "" || search !== "";

  return (
    // The filter card: style guide shadow-xs, a 0.5px Neutral_200 border, 12px corners, 16px padding.
    <div className="flex items-center justify-between gap-4 rounded-xl border-[0.5px] border-neutral-200 bg-neutral-25 p-4 shadow-xs">
      <SearchInput
        type="search"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            onSearchChange(draft.trim());
          }
        }}
        placeholder={label}
        aria-label={label}
        wrapperClassName="w-full md:w-[360px]"
      />
      <Button
        type="button"
        variant="link"
        size="sm"
        disabled={!canClear}
        // The filter card's disabled label is Neutral_400 (the screen design), not the Tertiary's Neutral_300.
        className="disabled:text-neutral-400"
        onClick={() => {
          setDraft("");
          onSearchChange("");
        }}
      >
        {translateOr(t, "CORE_COMMON_CLEAR_SEARCH", "Clear Search")}
      </Button>
    </div>
  );
}
