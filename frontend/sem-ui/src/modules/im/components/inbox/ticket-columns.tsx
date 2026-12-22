import { translateOr, useTranslate } from "@/shared";
import type { ReactNode } from "react";
import type { InboxRow } from "../../types/inbox";
import { SlaBadge } from "./SlaBadge";

export interface TicketColumn {
  key: string;
  header: string;
  /** Share of the desktop table's width (the table lays out fixed); with Ticket No.'s, adds to 100%. */
  width: string;
  render: (row: InboxRow) => ReactNode;
  /** The cell's plain text, shown on hover when the table cuts it short with "…". */
  text?: (row: InboxRow) => string;
  /** Centers the cell's data in the desktop table (the header stays left, like the others). */
  center?: boolean;
  /** Lines the phone card gives this field, every card alike so all cards are one height (default 1). */
  cardLines?: 1 | 2;
}

/**
 * Columns after "Ticket No.", shared by the desktop table and the mobile cards: the Figma's columns,
 * for every role. The days shown still follow each role's SLA (see resolveSla in inbox-transform).
 */
export function useTicketColumns(): TicketColumn[] {
  const { t } = useTranslate();
  const componentLabel = (row: InboxRow) =>
    row.incidentType
      ? translateOr(t, `SERVICEDEFS.${row.incidentType.toUpperCase()}`, row.incidentType)
      : "-";
  const statusLabel = (row: InboxRow) => translateOr(t, `CS_COMMON_${row.status}`, row.status);

  return [
    {
      key: "type",
      width: "21%",
      header: translateOr(t, "IM_INBOX_HEADER_COMPONENT", "Component"),
      render: (row) => componentLabel(row),
      text: (row) => componentLabel(row),
    },
    {
      key: "status",
      width: "33%",
      header: translateOr(t, "CS_TICKET_DETAILS_CURRENT_STATUS", "Current Status"),
      cardLines: 2,
      render: (row) => statusLabel(row),
      text: (row) => statusLabel(row),
    },
    {
      key: "sla",
      width: "22%",
      header: translateOr(t, "IM_INBOX_HEADER_DAYS_PENDING", "Days Pending for Resolution"),
      // Left, under the header's first letter, as the design (no longer centered in the column).
      render: (row) => <SlaBadge value={row.sla} />,
    },
  ];
}
