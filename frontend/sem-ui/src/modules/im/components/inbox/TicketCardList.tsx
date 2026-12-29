import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { InboxRow } from "../../types/inbox";
import type { TicketColumn } from "./ticket-columns";

interface TicketCardListProps {
  rows: InboxRow[];
  columns: TicketColumn[];
  detailsPath: (row: InboxRow) => string;
}

/**
 * Phone-width ticket list: one tappable card per ticket, same columns as the table. Every card is
 * the same height: each field gets a fixed number of lines (Current Status two, wrapping beside its
 * label as in the design, cut with "…" past that), and the duplicate tag sits beside the ticket
 * number instead of adding a line.
 */
export function TicketCardList({ rows, columns, detailsPath }: TicketCardListProps) {
  const { t } = useTranslate();

  return (
    <ul className="space-y-4">
      {rows.map((row) => (
        <li key={`${row.incidentId}-${row.tenantId}`}>
          <Link
            to={detailsPath(row)}
            className="block rounded-xl border border-primary-100 bg-neutral-25 p-4 shadow-default hover:border-primary-500"
          >
            <div className="flex h-[21px] items-center justify-between gap-2">
              <span className="min-w-0 truncate text-body-10 text-neutral-950" title={row.incidentId}>
                {row.incidentId}
              </span>
              {row.potentialDuplicate ? (
                <span className="shrink-0 rounded-md border border-failure-100 px-1.5 text-body-13 whitespace-nowrap text-failure-100">
                  {translateOr(t, "CS_INFO_POTENTIAL_DUPLICATE", "Potential duplicate")}
                </span>
              ) : null}
            </div>
            {/* "Label: value" lines, as the mobile frames show them. */}
            <dl className="mt-2 space-y-1.5 text-body-12">
              {columns.map((column) =>
                column.cardLines === 2 ? (
                  <div key={column.key} className="line-clamp-2 h-9" title={column.text?.(row)}>
                    <dt className="inline text-neutral-500">{column.header}:</dt>{" "}
                    <dd className="inline text-neutral-950">{column.render(row)}</dd>
                  </div>
                ) : (
                  <div key={column.key} className="flex h-5 items-center gap-x-1" title={column.text?.(row)}>
                    <dt className="shrink-0 text-neutral-500">{column.header}:</dt>
                    <dd className="min-w-0 truncate text-neutral-950">{column.render(row)}</dd>
                  </div>
                ),
              )}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
