import { translateOr, useTranslate } from "@/shared";
import type { ReactNode } from "react";
import type { InboxRow } from "../../types/inbox";
import { SlaBadge } from "./SlaBadge";

export interface TicketColumn {
  key: string;
  header: string;
  /** Share of the desktop table's width, from the Figma (the table lays out fixed). */
  width: string;
  render: (row: InboxRow) => ReactNode;
}

/**
 * Columns after "Ticket No.", shared by the desktop table and the mobile cards: the Figma's columns,
 * for every role. The days shown still follow each role's SLA (see resolveSla in inbox-transform).
 */
export function useTicketColumns(): TicketColumn[] {
  const { t } = useTranslate();

  return [
    {
      key: "type",
      width: "19%",
      header: translateOr(t, "IM_INBOX_HEADER_COMPONENT", "Component"),
      render: (row) =>
        row.incidentType
          ? translateOr(t, `SERVICEDEFS.${row.incidentType.toUpperCase()}`, row.incidentType)
          : "-",
    },
    {
      key: "status",
      width: "32%",
      header: translateOr(t, "CS_TICKET_DETAILS_CURRENT_STATUS", "Current Status"),
      render: (row) => translateOr(t, `CS_COMMON_${row.status}`, row.status),
    },
    {
      key: "sla",
      width: "28%",
      header: translateOr(t, "IM_INBOX_HEADER_DAYS_PENDING", "Days Pending for Resolution"),
      render: (row) => <SlaBadge value={row.sla} />,
    },
  ];
}
