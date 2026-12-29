import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export interface RecordColumn<TRow> {
  key: string;
  header: string;
  /** Share of the desktop table's width (the table lays out fixed). */
  width: string;
  /** The value as text: shown on one line, ending in "…" when it doesn't fit, with the rest on hover. */
  text?: (row: TRow) => string | undefined;
  /** Used instead of `text` for anything else, such as chips, which may wrap. */
  render?: (row: TRow) => ReactNode;
}

interface RecordListProps<TRow> {
  rows: TRow[];
  /** The first column heads the phone card. */
  columns: RecordColumn<TRow>[];
  rowKey: (row: TRow) => string;
  /** The page a row opens. */
  rowPath?: (row: TRow) => string;
  /** Buttons for a row: the table's last column, and the foot of the phone card. */
  actions?: { header: string; width: string; render: (row: TRow) => ReactNode };
  /** The width below which the table scrolls sideways, written out in full so Tailwind finds it. */
  minWidthClass?: string;
  /** The column shown beside the phone card's title. */
  cardBadgeKey?: string;
  /** Extra classes for a row's text, e.g. to strike it through. */
  textClassName?: (row: TRow) => string | undefined;
}

function RecordTable<TRow>({
  rows,
  columns,
  rowKey,
  rowPath,
  actions,
  minWidthClass = "min-w-[880px]",
  textClassName,
}: RecordListProps<TRow>) {
  const navigate = useNavigate();
  // Buttons need the room, so a table with actions has narrower gaps, as im's mobile change requests.
  const cell = actions ? "px-3" : "px-5";
  const headerCell = cn("h-10 py-0 text-left text-body-13 text-neutral-950", cell);

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
      <table className={cn("w-full table-fixed border-collapse", minWidthClass)}>
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
          {actions ? <col style={{ width: actions.width }} /> : null}
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={headerCell}>
                {column.header}
              </th>
            ))}
            {actions ? <th className={headerCell}>{actions.header}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const path = rowPath?.(row);
            return (
              <tr
                key={rowKey(row)}
                className={cn(
                  "h-16 text-body-9 text-neutral-900",
                  index % 2 === 0 && "bg-primary-50",
                  path && "cursor-pointer hover:bg-primary-100",
                )}
                onClick={
                  path
                    ? () => {
                        navigate({ to: path }).catch(() => {});
                      }
                    : undefined
                }
              >
                {columns.map((column, columnIndex) => {
                  if (column.render) {
                    return (
                      <td key={column.key} className={cn("py-2 align-middle", cell)}>
                        {column.render(row)}
                      </td>
                    );
                  }
                  const text = column.text?.(row) || "-";
                  return (
                    <td key={column.key} className={cn("py-2 align-middle", cell)}>
                      {path && columnIndex === 0 ? (
                        <Link
                          to={path}
                          title={text}
                          className="block truncate hover:text-primary-500 hover:underline"
                          onClick={(event) => event.stopPropagation()}
                        >
                          {text}
                        </Link>
                      ) : (
                        <div className={cn("truncate", textClassName?.(row))} title={text}>
                          {text}
                        </div>
                      )}
                    </td>
                  );
                })}
                {actions ? <td className={cn("py-2 align-middle", cell)}>{actions.render(row)}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const CARD = "block rounded-xl border border-primary-100 bg-neutral-25 p-4 shadow-default";

function RecordCards<TRow>({
  rows,
  columns,
  rowKey,
  rowPath,
  actions,
  cardBadgeKey,
  textClassName,
}: RecordListProps<TRow>) {
  const [titleColumn, ...others] = columns;
  const badgeColumn = others.find((column) => column.key === cardBadgeKey);
  const fields = others.filter((column) => column !== badgeColumn);

  return (
    <ul className="space-y-4">
      {rows.map((row) => {
        const path = rowPath?.(row);
        const content = (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className={cn("min-w-0 text-body-10 wrap-anywhere text-neutral-950", textClassName?.(row))}>
                {titleColumn.render ? titleColumn.render(row) : titleColumn.text?.(row) || "-"}
              </span>
              {badgeColumn?.render?.(row)}
            </div>
            <dl className="mt-2 space-y-1.5 text-body-12">
              {fields.map((column) => (
                <div key={column.key} className="flex flex-wrap items-center gap-x-1">
                  <dt className="text-neutral-500">{column.header}:</dt>
                  <dd className={cn("min-w-0 wrap-anywhere text-neutral-950", column.text && textClassName?.(row))}>
                    {column.render ? column.render(row) : column.text?.(row) || "-"}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        );
        return (
          <li key={rowKey(row)}>
            {path ? (
              <Link to={path} className={cn(CARD, "hover:border-primary-500")}>
                {content}
              </Link>
            ) : (
              <div className={CARD}>
                {content}
                {actions ? <div className="mt-3 text-body-9 text-neutral-900">{actions.render(row)}</div> : null}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Rows as im's lists show them: its table on desktop and tablet, one card per row on phones. */
export function RecordList<TRow>(props: RecordListProps<TRow>) {
  return (
    <>
      <div className="hidden md:block">
        <RecordTable {...props} />
      </div>
      <div className="md:hidden">
        <RecordCards {...props} />
      </div>
    </>
  );
}
