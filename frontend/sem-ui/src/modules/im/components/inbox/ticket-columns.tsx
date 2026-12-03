import { translateOr, useTranslate } from "@/shared";
import type { ReactNode } from "react";
import type { InboxRow } from "../../types/inbox";
import { SlaBadge } from "./SlaBadge";

export interface TicketColumn {
  key: string;
  header: string;
  render: (row: InboxRow) => ReactNode;
}

/**
 * Columns after "Ticket No.", shared by the desktop table and the mobile cards. End users get the
 * Figma columns; every other role keeps the columns micro-ui shows them.
 */
export function useTicketColumns(endUserView: boolean): TicketColumn[] {
  const { t } = useTranslate();

  const typeLabel = (code: string) =>
    code ? translateOr(t, `SERVICEDEFS.${code.toUpperCase()}`, code) : "-";
  const status: TicketColumn = {
    key: "status",
    header: translateOr(t, "CS_TICKET_DETAILS_CURRENT_STATUS", "Current Status"),
    render: (row) => translateOr(t, `CS_COMMON_${row.status}`, row.status),
  };
  const sla = (header: string): TicketColumn => ({
    key: "sla",
    header,
    render: (row) => <SlaBadge value={row.sla} />,
  });

  if (endUserView) {
    return [
      {
        key: "type",
        header: translateOr(t, "IM_INBOX_HEADER_COMPONENT", "Component"),
        render: (row) => typeLabel(row.incidentType),
      },
      status,
      sla(translateOr(t, "IM_INBOX_HEADER_DAYS_PENDING", "Days Pending for Resolution")),
    ];
  }

  return [
    {
      key: "type",
      header: translateOr(t, "CS_TICKET_TYPE", "Ticket Type"),
      render: (row) => typeLabel(row.incidentType),
    },
    {
      key: "subType",
      header: translateOr(t, "CS_TICKET_SUB_TYPE", "Sub Type"),
      render: (row) => typeLabel(row.incidentSubType),
    },
    status,
    {
      key: "facility",
      header: translateOr(t, "CS_COMPLAINT_PHC_TYPE", "Facility"),
      // An untranslated facility is one long unbroken key; let it wrap so it can't widen the table.
      render: (row) => (
        <span className="block max-w-60 wrap-anywhere">
          {row.facility === "-" ? "-" : translateOr(t, row.facility, row.facility)}
        </span>
      ),
    },
    {
      key: "owner",
      header: translateOr(t, "WF_INBOX_HEADER_CURRENT_OWNER", "Current Owner"),
      // A person's or vendor's name: shown as-is, never translated.
      render: (row) => row.taskOwner,
    },
    sla(translateOr(t, "WF_INBOX_HEADER_SLA_DAYS_REMAINING", "SLA Days Remaining")),
  ];
}
