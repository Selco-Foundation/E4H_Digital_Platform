import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import type { InboxRow } from "../../types/inbox";
import type { TicketColumn } from "./ticket-columns";

interface TicketTableProps {
  rows: InboxRow[];
  columns: TicketColumn[];
  detailsPath: (row: InboxRow) => string;
}

/**
 * Desktop/tablet ticket list: the style guide's table, every other row tinted. Column widths follow
 * the Figma (Ticket No. 21%, then each column's `width`), so a long status stays on one line.
 */
export function TicketTable({ rows, columns, detailsPath }: TicketTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
      <table className="w-full min-w-[720px] table-fixed border-collapse">
        <colgroup>
          <col style={{ width: "21%" }} />
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className="h-10 px-5 py-0 text-left text-body-13 text-neutral-950">
              {translateOr(t, "CS_COMMON_TICKET_NO", "Ticket No.")}
            </th>
            {columns.map((column) => (
              <th key={column.key} className="h-10 px-5 py-0 text-left text-body-13 text-neutral-950">
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => {
            const path = detailsPath(row);
            return (
              <tr
                key={`${row.incidentId}-${row.tenantId}`}
                className={cn(
                  "cursor-pointer text-body-9 text-neutral-900 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to: path }).catch(() => {});
                }}
              >
                <td className="px-5 py-2.5 whitespace-nowrap">
                  <Link
                    to={path}
                    className="hover:text-primary-500 hover:underline"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {row.incidentId}
                  </Link>
                  {row.potentialDuplicate ? (
                    <span className="mt-1 block w-fit rounded-md border border-failure-100 px-1.5 text-body-13 text-failure-100">
                      {translateOr(t, "CS_INFO_POTENTIAL_DUPLICATE", "Potential duplicate")}
                    </span>
                  ) : null}
                </td>
                {columns.map((column) => (
                  <td key={column.key} className="px-5 py-2.5">
                    {column.render(row)}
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
