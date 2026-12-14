import { translateOr, useTranslate, type MobileChangeRequestView } from "@/shared";
import { Badge, Button, cn } from "@/ui";
import type { ReactNode } from "react";
import {
  facilityLabel,
  fillPlaceholders,
  formatRequestDate,
  formatRequestNumber,
  lastColumnHeading,
  statusChipClass,
  statusLabel,
  type MobileChangeDecision,
  type MobileChangeTab,
} from "../../utils/mobile-change-review";

interface MobileChangeRequestListProps {
  requests: MobileChangeRequestView[];
  tab: MobileChangeTab;
  onDecide: (decision: MobileChangeDecision, request: MobileChangeRequestView) => void;
}

interface Column {
  key: string;
  header: string;
  /** Share of the table's width. */
  width: string;
  render: (request: MobileChangeRequestView) => ReactNode;
}

function StatusChip({ status }: { status?: string }) {
  const { t } = useTranslate();
  return <Badge className={cn("rounded-full px-2.5", statusChipClass(status))}>{statusLabel(t, status)}</Badge>;
}

/** Approve / Reject while the request is pending; otherwise the CRM's remark and decision date. */
function ActionCell({
  request,
  onDecide,
  fullWidth,
}: {
  request: MobileChangeRequestView;
  onDecide: MobileChangeRequestListProps["onDecide"];
  fullWidth?: boolean;
}) {
  const { t } = useTranslate();

  if (request.isPending) {
    const buttonClass = fullWidth ? "flex-1" : undefined;
    return (
      <div className="flex gap-2">
        <Button type="button" size="sm" className={buttonClass} onClick={() => onDecide("APPROVE", request)}>
          {translateOr(t, "MOBILE_CHANGE_APPROVE", "Approve")}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className={buttonClass}
          onClick={() => onDecide("REJECT", request)}
        >
          {translateOr(t, "MOBILE_CHANGE_REJECT", "Reject")}
        </Button>
      </div>
    );
  }

  if (!request.comment && !request.actionTime) {
    return <span>-</span>;
  }

  return (
    <div className="space-y-0.5 [overflow-wrap:anywhere]">
      {request.comment ? <p>{request.comment}</p> : null}
      {request.actionTime ? (
        <p className="text-body-12 text-neutral-600">
          {fillPlaceholders(translateOr(t, "MOBILE_CHANGE_DECIDED_ON", "Decided on {{date}}"), {
            date: formatRequestDate(request.actionTime),
          })}
        </p>
      ) : null}
    </div>
  );
}

function useColumns(): Column[] {
  const { t } = useTranslate();
  return [
    {
      key: "raisedOn",
      header: translateOr(t, "MOBILE_CHANGE_COL_RAISED_ON", "Raised On"),
      width: "11%",
      render: (request) => <span className="whitespace-nowrap">{formatRequestDate(request.createdTime)}</span>,
    },
    {
      key: "requestedBy",
      header: translateOr(t, "MOBILE_CHANGE_COL_REQUESTED_BY", "Requested By"),
      width: "12%",
      render: (request) => request.userName || "-",
    },
    {
      key: "facility",
      header: translateOr(t, "MOBILE_CHANGE_COL_FACILITY", "Facility"),
      width: "15%",
      render: (request) => facilityLabel(t, request),
    },
    {
      key: "current",
      header: translateOr(t, "MOBILE_CHANGE_COL_CURRENT", "Current Number"),
      width: "15%",
      render: (request) => (
        <span className="whitespace-nowrap">{formatRequestNumber(request.currentMobileNumber)}</span>
      ),
    },
    {
      key: "new",
      header: translateOr(t, "MOBILE_CHANGE_COL_NEW", "New Number"),
      width: "15%",
      render: (request) => (
        <span className="font-semibold whitespace-nowrap">{formatRequestNumber(request.newMobileNumber)}</span>
      ),
    },
    {
      key: "status",
      header: translateOr(t, "MOBILE_CHANGE_COL_STATUS", "Status"),
      width: "11%",
      render: (request) => <StatusChip status={request.status} />,
    },
  ];
}

/** Desktop/tablet: the style guide's table, every other row tinted, as the inbox's TicketTable. */
export function MobileChangeRequestTable({ requests, tab, onDecide }: MobileChangeRequestListProps) {
  const { t } = useTranslate();
  const columns = useColumns();

  return (
    <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
      <table className="w-full min-w-[880px] table-fixed border-collapse">
        <colgroup>
          {columns.map((column) => (
            <col key={column.key} style={{ width: column.width }} />
          ))}
          <col style={{ width: "21%" }} />
        </colgroup>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className="h-10 px-3 py-0 text-left text-body-13 text-neutral-950">
                {column.header}
              </th>
            ))}
            <th className="h-10 px-3 py-0 text-left text-body-13 text-neutral-950">{lastColumnHeading(t, tab)}</th>
          </tr>
        </thead>
        <tbody>
          {requests.map((request, index) => (
            <tr
              key={request.id}
              className={cn("text-body-9 text-neutral-900", index % 2 === 0 && "bg-primary-50")}
            >
              {columns.map((column) => (
                <td key={column.key} className="px-3 py-2.5 align-middle">
                  {column.render(request)}
                </td>
              ))}
              <td className="px-3 py-2.5 align-middle">
                <ActionCell request={request} onDecide={onDecide} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Phone width: one card per request, as the inbox's TicketCardList. */
export function MobileChangeRequestCardList({ requests, onDecide }: Omit<MobileChangeRequestListProps, "tab">) {
  // Name and status head the card; the raised-on date goes last, as in micro-ui's mobile cards.
  const [raisedOn, ...rest] = useColumns().filter(
    (column) => column.key !== "requestedBy" && column.key !== "status",
  );
  const columns = [...rest, raisedOn];

  return (
    <ul className="space-y-3">
      {requests.map((request) => (
        <li
          key={request.id}
          className="space-y-3 rounded-xl border border-primary-100 bg-neutral-25 p-4 shadow-default"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-10 text-neutral-950">{request.userName || "-"}</span>
            <StatusChip status={request.status} />
          </div>
          {/* "Label: value" lines, as the inbox's mobile cards show them. */}
          <dl className="space-y-1.5 text-body-12">
            {columns.map((column) => (
              <div key={column.key} className="flex flex-wrap items-center gap-x-1">
                <dt className="text-neutral-500">{column.header}:</dt>
                <dd className="text-neutral-950">{column.render(request)}</dd>
              </div>
            ))}
          </dl>
          <div className="text-body-9 text-neutral-900">
            <ActionCell request={request} onDecide={onDecide} fullWidth />
          </div>
        </li>
      ))}
    </ul>
  );
}
