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

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-25 px-4 py-[15px] shadow-default md:flex-row md:items-center md:justify-between md:gap-6">
      <label htmlFor="ir-installation-plan-search" className="shrink-0 text-body-10 text-neutral-950">
        {label}
      </label>
      <div className="flex min-w-0 items-center gap-4">
        <SearchInput
          id="ir-installation-plan-search"
          type="search"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              onSearchChange(draft.trim());
            }
          }}
          wrapperClassName="w-full md:w-[520px]"
        />
        <Button
          type="button"
          variant="link"
          size="sm"
          className="px-0"
          onClick={() => {
            setDraft("");
            onSearchChange("");
          }}
        >
          {translateOr(t, "CORE_COMMON_CLEAR_SEARCH", "Clear Search")}
        </Button>
      </div>
    </div>
  );
}
