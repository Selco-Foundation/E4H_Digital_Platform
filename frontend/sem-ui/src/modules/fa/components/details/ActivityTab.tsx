import { translateOr, useTranslate } from "@/shared";
import { Button, CheckboxDropdown, LoadingCard, MessageCard, RecordList, type RecordColumn } from "@/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useActivityTypes, useFacilityActivities } from "../../hooks/use-activities";
import type { ActivityRow } from "../../utils/activities";
import { activityPath, assessmentPath } from "../../utils/paths";
import { RectificationBadge } from "../RectificationBadge";
import { TablePagination } from "../TablePagination";
import { TabFilters } from "./TabFilters";

/** The work done at a facility, each with a link to its report. */
export function ActivityTab({ facilityId }: { facilityId: string }) {
  const { t } = useTranslate();
  const [activityCodes, setActivityCodes] = useState<string[]>([]);
  const [page, setPage] = useState({ pageOffset: 0, pageSize: 10 });
  const { data: types = [] } = useActivityTypes();
  const { data, isLoading, isError } = useFacilityActivities({ facilityId, activityCodes, ...page });

  const filterBy = (codes: string[]) => {
    setActivityCodes(codes);
    setPage({ ...page, pageOffset: 0 });
  };

  const columns: RecordColumn<ActivityRow>[] = [
    {
      key: "type",
      header: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"),
      width: "20%",
      render: (row) => (
        <span className="flex flex-wrap items-center gap-2">
          {row.type || "-"}
          {row.isRectification ? <RectificationBadge /> : null}
        </span>
      ),
    },
    {
      key: "project",
      header: translateOr(t, "PROJECT_ID", "Project ID"),
      width: "20%",
      text: (row) => row.projectName,
    },
    {
      key: "plan",
      header: translateOr(t, "ACTIVITY_ID", "Activity ID"),
      width: "20%",
      text: (row) => row.planName,
    },
    {
      key: "start",
      header: translateOr(t, "ACTIVITY_START_DATE", "Start Date"),
      width: "13%",
      text: (row) => row.startDate,
    },
    {
      key: "end",
      header: translateOr(t, "ACTIVITY_END_DATE", "End Date"),
      width: "13%",
      text: (row) => row.endDate,
    },
  ];

  let list;
  if (isLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!data?.activities.length) {
    list = <MessageCard>{translateOr(t, "CS_NO_ACTIVITIES_FOUND", "No activities found")}</MessageCard>;
  } else {
    list = (
      <RecordList
        rows={data.activities}
        columns={columns}
        rowKey={(row) => row.id}
        actions={{
          header: translateOr(t, "ACTIVITY_REPORT", "Report"),
          width: "14%",
          render: (row) => (
            <Button asChild variant="link" size="sm" className="px-0">
              <Link to={row.isAssessment ? assessmentPath(facilityId, row.id) : activityPath(facilityId, row.id)}>
                {translateOr(t, "VIEW_REPORTS", "View Reports")}
              </Link>
            </Button>
          ),
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <TabFilters canClear={activityCodes.length > 0} onClear={() => filterBy([])}>
        <CheckboxDropdown
          label={translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type")}
          options={types.map(({ code, name }) => ({ value: code, label: name || code }))}
          selected={activityCodes}
          onChange={filterBy}
          emptyText={translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found")}
        />
      </TabFilters>
      {list}
      <TablePagination
        {...page}
        totalCount={data?.totalCount}
        onChange={(next) => setPage((current) => ({ ...current, ...next }))}
      />
    </div>
  );
}
