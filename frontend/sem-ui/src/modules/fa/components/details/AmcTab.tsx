import { translateOr, useTranslate } from "@/shared";
import { Badge, Button, LoadingCard, MessageCard, RecordList, type RecordColumn } from "@/ui";
import { useState } from "react";
import { useAmcConfigurations } from "../../hooks/use-amc";
import type { AmcRow } from "../../utils/amc";
import { codeLabel } from "../../utils/labels";
import { TablePagination } from "../TablePagination";
import { AmcVisitsDialog } from "./AmcVisitsDialog";

/** A facility's maintenance contracts (AMC). */
export function AmcTab({ facilityId }: { facilityId: string }) {
  const { t } = useTranslate();
  const [page, setPage] = useState({ pageOffset: 0, pageSize: 10 });
  const [shownId, setShownId] = useState<string | null>(null);
  const { data, isLoading, isError } = useAmcConfigurations({ facilityId, ...page });

  const columns: RecordColumn<AmcRow>[] = [
    { key: "project", header: translateOr(t, "PROJECT_ID", "Project ID"), width: "12%", text: (row) => row.projectName },
    { key: "start", header: translateOr(t, "AMC_START_DATE", "Start Date"), width: "11%", text: (row) => row.startDate },
    { key: "vendor", header: translateOr(t, "AMC_VENDOR", "Vendor"), width: "12%", text: (row) => row.vendorName },
    {
      key: "configuration",
      header: translateOr(t, "AMC_CONFIGURATION", "Configuration"),
      width: "18%",
      render: (row) => (
        <>
          <span className="block">Frequency: {row.frequency || "-"}</span>
          <span className="block">Duration: {row.duration || "-"}</span>
        </>
      ),
    },
    {
      key: "visits",
      header: translateOr(t, "COMPLETED_VISITS", "Completed Visits"),
      width: "12%",
      render: (row) => `${row.completedVisits}/${row.totalVisits} ${translateOr(t, "COMPLETED", "Completed")}`,
    },
    {
      key: "status",
      header: translateOr(t, "AMC_STATUS", "Status"),
      width: "9%",
      text: (row) => row.status && codeLabel(t, "AMC_STATUS_", row.status),
    },
    {
      key: "assets",
      header: translateOr(t, "LINKED_ASSETS", "Linked Assets"),
      width: "14%",
      render: (row) =>
        row.serialNumbers.length ? (
          <span className="flex flex-wrap gap-1">
            {row.serialNumbers.map((serial) => (
              <Badge
                key={serial}
                className="max-w-full bg-chip-success whitespace-normal text-chip-success-foreground wrap-anywhere"
              >
                {serial}
              </Badge>
            ))}
          </span>
        ) : (
          "-"
        ),
    },
  ];

  let list;
  if (isLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!data?.configurations.length) {
    list = <MessageCard>{translateOr(t, "NO_AMC_FOUND", "No AMC found")}</MessageCard>;
  } else {
    list = (
      <RecordList
        rows={data.configurations}
        columns={columns}
        rowKey={(row) => row.id}
        minWidthClass="min-w-[1000px]"
        actions={{
          header: translateOr(t, "VISIT_REPORTS", "Visit Reports"),
          width: "12%",
          render: (row) => (
            <Button type="button" variant="link" size="sm" className="px-0" onClick={() => setShownId(row.id)}>
              {translateOr(t, "VIEW_REPORTS", "View Reports")}
            </Button>
          ),
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      {list}
      <TablePagination
        {...page}
        totalCount={data?.totalCount}
        onChange={(next) => setPage((current) => ({ ...current, ...next }))}
      />
      {shownId ? <AmcVisitsDialog configurationId={shownId} onClose={() => setShownId(null)} /> : null}
    </div>
  );
}
