import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { InboxRow } from "../../types/inbox";
import type { TicketColumn } from "./ticket-columns";

interface TicketCardListProps {
  rows: InboxRow[];
  columns: TicketColumn[];
  detailsPath: (row: InboxRow) => string;
}

/** Phone-width ticket list: one tappable card per ticket, same columns as the table. */
export function TicketCardList({ rows, columns, detailsPath }: TicketCardListProps) {
  const { t } = useTranslate();

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li key={`${row.incidentId}-${row.tenantId}`}>
          <Link
            to={detailsPath(row)}
            className="block rounded-xl border border-primary-100 bg-neutral-25 p-4 shadow-default hover:border-primary-500"
          >
            <span className="text-body-10 text-neutral-950">{row.incidentId}</span>
            {row.potentialDuplicate ? (
              <span className="mt-1 block w-fit rounded-md border border-failure-100 px-1.5 text-body-13 text-failure-100">
                {translateOr(t, "CS_INFO_POTENTIAL_DUPLICATE", "Potential duplicate")}
              </span>
            ) : null}
            {/* "Label: value" lines, as the mobile frames show them. */}
            <dl className="mt-2 space-y-1.5 text-body-12">
              {columns.map((column) => (
                <div key={column.key} className="flex flex-wrap items-center gap-x-1">
                  <dt className="text-neutral-500">{column.header}:</dt>
                  <dd className="text-neutral-950">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
