import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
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
            className="block rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-body-11 text-neutral-950">{row.incidentId}</span>
              <ChevronRight className="size-5 text-neutral-400" aria-hidden="true" />
            </div>
            {row.potentialDuplicate ? (
              <span className="mt-1 block w-fit rounded-md border border-failure-100 px-1.5 text-body-13 text-failure-100">
                {translateOr(t, "CS_INFO_POTENTIAL_DUPLICATE", "Potential duplicate")}
              </span>
            ) : null}
            <dl className="mt-3 space-y-2">
              {columns.map((column) => (
                <div key={column.key} className="flex items-start justify-between gap-4">
                  <dt className="text-body-12 text-neutral-500">{column.header}</dt>
                  <dd className="text-right text-body-9 text-neutral-900">{column.render(row)}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
