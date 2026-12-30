import { translateOr, useDebouncedValue, useTranslate } from "@/shared";
import { Button, SearchInput } from "@/ui";
import { useEffect, useState } from "react";

interface ListSearchProps {
  /** The box's placeholder and accessible name. */
  label: string;
  /** How long after the user stops typing the search runs, as installation-ui waits on that list. */
  debounceMs: number;
  /** The text currently searched for (from the URL). */
  search: string;
  onSearchChange: (search: string) => void;
  /** Enabled only once there is text. */
  onClear: () => void;
}

/** The search card above a list: one search box and Clear Search. */
export function ListSearch({ label, debounceMs, search, onSearchChange, onClear }: ListSearchProps) {
  const { t } = useTranslate();
  const [draft, setDraft] = useState(search);
  const debouncedDraft = useDebouncedValue(draft.trim(), debounceMs);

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
          onClear();
        }}
      >
        {translateOr(t, "CORE_COMMON_CLEAR_SEARCH", "Clear Search")}
      </Button>
    </div>
  );
}
