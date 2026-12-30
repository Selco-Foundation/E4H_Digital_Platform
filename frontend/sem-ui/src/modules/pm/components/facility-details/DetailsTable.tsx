import { translateOr, useTranslate } from "@/shared";
import { Button, cn } from "@/ui";
import { useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

export interface DetailsColumn<T> {
  key: string;
  label: string;
  value: (row: T) => ReactNode;
  /** Left out of the phone cards, e.g. a link the whole card already is. */
  tableOnly?: boolean;
}

interface DetailsListProps<T> {
  rows: T[];
  columns: DetailsColumn<T>[];
  rowKey: (row: T) => string;
  /** Where a row leads; a row without one isn't clickable. */
  rowPath?: (row: T) => string;
  /** The phone card's heading. */
  cardTitle: (row: T) => ReactNode;
}

// The plan tables' cells: one line each, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free text stops growing its column here and ends in "…", full text on hover.
export const LONG_TEXT = "block max-w-60 truncate";

/** One of the facility's lists in the style guide's table, as the plan lists draw it. */
export function DetailsTable<T>({ rows, columns, rowKey, rowPath }: Omit<DetailsListProps<T>, "cardTitle">) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const to = rowPath?.(row);
            return (
              <tr
                key={rowKey(row) || index}
                className={cn(
                  "h-10 text-body-12 text-neutral-950",
                  to && "cursor-pointer hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={
                  to
                    ? () => {
                        navigate({ to }).catch(() => {});
                      }
                    : undefined
                }
              >
                {columns.map((column) => (
                  <td key={column.key} className={BODY_CELL}>
                    {column.value(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Phone-width rows: one card each with the table's columns as "Label: value" lines. */
export function DetailsCardList<T>({ rows, columns, rowKey, rowPath, cardTitle }: DetailsListProps<T>) {
  const navigate = useNavigate();
  const cardColumns = columns.filter((column) => !column.tableOnly);

  return (
    <ul className="flex flex-col gap-4">
      {rows.map((row, index) => {
        const to = rowPath?.(row);
        return (
          <li
            key={rowKey(row) || index}
            className={cn(
              "flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4",
              to && "cursor-pointer hover:border-primary-500",
            )}
            onClick={
              to
                ? () => {
                    navigate({ to }).catch(() => {});
                  }
                : undefined
            }
          >
            <span className="truncate text-body-10 text-neutral-950">{cardTitle(row)}</span>
            <dl className="flex flex-col gap-2">
              {cardColumns.map((column) => (
                <div key={column.key} className="flex items-start gap-1">
                  <dt className="shrink-0 text-body-12 text-neutral-500">{column.label}:</dt>
                  <dd className="min-w-0 text-body-13 text-neutral-950">{column.value(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

/** The table on wide screens and the cards on phones; CSS shows one per screen width. */
export function DetailsList<T>(props: DetailsListProps<T>) {
  return (
    <>
      <div className="hidden md:block">
        <DetailsTable {...props} />
      </div>
      <div className="md:hidden">
        <DetailsCardList {...props} />
      </div>
    </>
  );
}

/** A tab's message in place of its list: nothing found, or the list couldn't load. */
export function DetailsEmpty({ text }: Readonly<{ text: string }>) {
  return (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );
}

/**
 * A tab's filter card: the filters and "clear all filters" on the right, as the list toolbars,
 * without a search box (installation-ui's tabs have none, nor does the server search here).
 */
export function DetailsFilterBar({
  filters,
  canClear,
  onClearAll,
}: Readonly<{ filters: ReactNode; canClear: boolean; onClearAll: () => void }>) {
  const { t } = useTranslate();

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 rounded-xl border-[0.5px] border-neutral-200 bg-neutral-25 p-4 shadow-xs">
      {filters}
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
  );
}
