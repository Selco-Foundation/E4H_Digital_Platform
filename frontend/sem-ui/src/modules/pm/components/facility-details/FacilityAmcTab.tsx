import { translateOr, useTranslate } from "@/shared";
import { Pagination, Skeleton } from "@/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useFacilityAmcs } from "../../hooks/use-facility-details";
import type { FacilityAmcItem } from "../../types/facility-details";
import { pmAmcVisitsPath } from "../../utils/paths";
import { planStatusLabel } from "../../utils/project-labels";
import { ActivityChips } from "../project/ActivityChips";
import { DetailsEmpty, DetailsList, LONG_TEXT, type DetailsColumn } from "./DetailsTable";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page, as the other PM lists.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/**
 * The facility's AMCs, as installation-ui's AMC tab. Its one Configuration column is split into
 * duration and visit frequency, as the AMCs list; "View Reports" opens the AMC's visits page, where
 * installation-ui opened a pop-up of the same visits and reports.
 */
export function FacilityAmcTab({ facilityId }: Readonly<{ facilityId: string }>) {
  const { t } = useTranslate();
  const [pageOffset, setPageOffset] = useState(0);
  const amcsQuery = useFacilityAmcs({ facilityId, pageOffset, pageSize: PAGE_SIZE });

  const completed = translateOr(t, "COMPLETED", "Completed");
  const viewReports = translateOr(t, "VIEW_REPORTS", "View Reports");
  const columns: DetailsColumn<FacilityAmcItem>[] = [
    {
      key: "projectName",
      label: translateOr(t, "PROJECT_ID", "Project ID"),
      value: (amc) => (
        <span className={LONG_TEXT} title={amc.projectName}>
          {amc.projectName}
        </span>
      ),
    },
    { key: "startDate", label: translateOr(t, "AMC_START_DATE", "AMC Start Date"), value: (amc) => amc.startDate },
    {
      key: "vendorName",
      label: translateOr(t, "AMC_VENDOR", "AMC Vendor"),
      value: (amc) => (
        <span className={LONG_TEXT} title={amc.vendorName}>
          {amc.vendorName}
        </span>
      ),
    },
    {
      key: "durationMonths",
      label: translateOr(t, "AMC_DURATION_MONTHS", "Duration (Months)"),
      value: (amc) => amc.durationMonths,
    },
    {
      key: "visitFrequencyMonths",
      label: translateOr(t, "AMC_VISIT_FREQUENCY_MONTHS", "Visit Frequency (Months)"),
      value: (amc) => amc.visitFrequencyMonths,
    },
    {
      key: "visits",
      label: translateOr(t, "COMPLETED_VISITS", "Completed Visits"),
      value: (amc) => (amc.visits === "-" ? "-" : `${amc.visits} ${completed}`),
    },
    {
      key: "status",
      label: translateOr(t, "AMC_STATUS", "Status"),
      value: (amc) => planStatusLabel(t, "amc", amc.status),
    },
    {
      key: "linkedAssets",
      label: translateOr(t, "LINKED_ASSETS", "Linked Assets"),
      // The same success chips as the AMCs list's asset types, on one line in the table.
      value: (amc) => <ActivityChips activities={amc.assetSerialNumbers.map((name) => ({ name }))} oneLine />,
    },
    {
      key: "visitReports",
      label: translateOr(t, "VISIT_REPORTS", "Visit Reports"),
      value: (amc) => (
        <Link
          to={pmAmcVisitsPath(amc.id)}
          className="text-primary-500 hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {viewReports}
        </Link>
      ),
      // The whole card opens the visits on phones.
      tableOnly: true,
    },
  ];

  const amcs = amcsQuery.data?.amcs ?? [];
  let list;
  if (amcsQuery.isError) {
    list = <DetailsEmpty text={translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")} />;
  } else if (amcsQuery.isPending) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  } else if (amcs.length === 0) {
    list = <DetailsEmpty text={translateOr(t, "NO_AMC_FOUND", "No AMC found")} />;
  } else {
    list = (
      <DetailsList
        rows={amcs}
        columns={columns}
        rowKey={(amc) => amc.id}
        rowPath={(amc) => pmAmcVisitsPath(amc.id)}
        cardTitle={(amc) => amc.projectName}
      />
    );
  }

  const goToOffset = (nextOffset: number) => setPageOffset(Math.max(0, nextOffset));

  return (
    <div className="space-y-4">
      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={amcsQuery.data?.totalCount ?? 0}
          pageSizeLimit={PAGE_SIZE}
          onNextPage={() => goToOffset(pageOffset + PAGE_SIZE)}
          onPrevPage={() => goToOffset(pageOffset - PAGE_SIZE)}
          onPageChange={(page) => goToOffset(page * PAGE_SIZE)}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
