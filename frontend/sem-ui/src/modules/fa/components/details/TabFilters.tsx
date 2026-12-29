import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import type { ReactNode } from "react";

interface TabFiltersProps {
  canClear: boolean;
  onClear: () => void;
  /** The filter dropdowns. */
  children: ReactNode;
}

/** The filter card above a tab's table. */
export function TabFilters({ canClear, onClear, children }: TabFiltersProps) {
  const { t } = useTranslate();
  return (
    <div className="flex flex-wrap items-center gap-3 md:rounded-xl md:border md:border-neutral-200 md:bg-neutral-25 md:p-4 md:shadow-default">
      {children}
      <Button type="button" variant="link" size="sm" className="px-0 md:ml-auto" disabled={!canClear} onClick={onClear}>
        {translateOr(t, "CORE_COMMON_CLEAR_ALL_FILTERS", "clear all filters")}
      </Button>
    </div>
  );
}
