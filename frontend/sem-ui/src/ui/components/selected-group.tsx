import { XIcon } from "./icons";

import { translateOr, useTranslate } from "@/shared";
import { LockedMark } from "./multi-select";

/** Removable chip list for a "Selected" summary panel: one level of BoundaryMultiPicker. */
interface SelectedGroupProps {
  title: string;
  emptyLabel: string;
  items: { code: string; name: string }[];
  onRemove?: (code: string) => void;
  disabled?: boolean;
  /** Items that cannot be removed, mapped to why: they show a lock with that reason instead of the
   *  remove button. */
  locked?: ReadonlyMap<string, string>;
}

export function SelectedGroup({
  title,
  emptyLabel,
  items,
  onRemove,
  disabled = false,
  locked,
}: Readonly<SelectedGroupProps>) {
  const { t } = useTranslate();
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body-13 text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="text-body-9 text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <span
              key={item.code}
              className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground"
            >
              {item.name}
              {!disabled && locked?.has(item.code) ? <LockedMark reason={locked.get(item.code)} /> : null}
              {!disabled && onRemove && !locked?.has(item.code) ? (
                <button
                  type="button"
                  onClick={() => onRemove(item.code)}
                  aria-label={`${translateOr(t, "ES_PM_REMOVE", "Remove")} ${item.name}`}
                  className="rounded-full hover:bg-black/10"
                >
                  <XIcon className="size-3" />
                </button>
              ) : null}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
