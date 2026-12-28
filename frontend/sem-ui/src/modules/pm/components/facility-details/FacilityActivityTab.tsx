import { translateOr, useTranslate } from "@/shared";
import { Pagination, RectificationBadge, Skeleton } from "@/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { useFacilityActivities } from "../../hooks/use-facility-details";
import { useActivityMasters } from "../../hooks/use-field-plan-wizard";
import type { FacilityActivityItem } from "../../types/facility-details";
import { pmAssessmentFacilityPath, pmFacilityActivityDetailsPath } from "../../utils/paths";
import { AssessmentFilterPopover } from "../assessment-details/AssessmentFilterPopover";
import { DetailsEmpty, DetailsFilterBar, DetailsList, LONG_TEXT, type DetailsColumn } from "./DetailsTable";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page, as the other PM lists.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";
// An AMC visit isn't an activity of the facility's own; its AMCs have their own tab.
const AMC_ACTIVITY_CODE = "AMC";

/** Where an activity's report is: an assessment's answers, or an installation's review page. */
export function facilityActivityPath(activity: FacilityActivityItem): string {
  return activity.isAssessment
    ? pmAssessmentFacilityPath(activity.projectId, activity.fieldPlanId, activity.id)
    : pmFacilityActivityDetailsPath(activity.fieldPlanId, activity.id);
}

/** The activities carried out at the facility, filtered by activity type, as installation-ui's Activity tab. */
export function FacilityActivityTab({ facilityId }: Readonly<{ facilityId: string }>) {
  const { t } = useTranslate();
  const [activityCodes, setActivityCodes] = useState<string[]>([]);
  const [pageOffset, setPageOffset] = useState(0);

  const activityMastersQuery = useActivityMasters();
  const activitiesQuery = useFacilityActivities({ facilityId, activityCodes, pageOffset, pageSize: PAGE_SIZE });

  const masters = (activityMastersQuery.data ?? []).filter((activity) => activity.code !== AMC_ACTIVITY_CODE);
  const activityName = (code: string) =>
    code ? (activityMastersQuery.data?.find((activity) => activity.code === code)?.name ?? code) : "-";

  // A changed filter starts again from the first page.
  const changeActivityCodes = (codes: string[]) => {
    setActivityCodes(codes);
    setPageOffset(0);
  };

  const viewReports = translateOr(t, "VIEW_REPORTS", "View Reports");
  const columns: DetailsColumn<FacilityActivityItem>[] = [
    {
      key: "activityType",
      label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"),
      value: (activity) => (
        <span className="flex items-center gap-2">
          {activityName(activity.activityType)}
          {activity.isRectificationSite ? <RectificationBadge /> : null}
        </span>
      ),
    },
    {
      key: "projectName",
      label: translateOr(t, "PROJECT_ID", "Project ID"),
      value: (activity) => (
        <span className={LONG_TEXT} title={activity.projectName}>
          {activity.projectName}
        </span>
      ),
    },
    {
      key: "fieldPlanName",
      label: translateOr(t, "ACTIVITY_ID", "Activity ID"),
      value: (activity) => (
        <span className={LONG_TEXT} title={activity.fieldPlanName}>
          {activity.fieldPlanName}
        </span>
      ),
    },
    {
      key: "startDate",
      label: translateOr(t, "ACTIVITY_START_DATE", "Activity Start Date"),
      value: (activity) => activity.startDate,
    },
    {
      key: "endDate",
      label: translateOr(t, "ACTIVITY_END_DATE", "Activity End Date"),
      value: (activity) => activity.endDate,
    },
    {
      key: "report",
      label: translateOr(t, "ACTIVITY_REPORT", "Activity Report"),
      value: (activity) => (
        <Link
          to={facilityActivityPath(activity)}
          className="text-primary-500 hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {viewReports}
        </Link>
      ),
      // The whole card opens the report on phones.
      tableOnly: true,
    },
  ];

  const activities = activitiesQuery.data?.activities ?? [];
  let list;
  if (activitiesQuery.isError) {
    list = <DetailsEmpty text={translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")} />;
  } else if (activitiesQuery.isPending) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-48 w-full" />
      </div>
    );
  } else if (activities.length === 0) {
    list = <DetailsEmpty text={translateOr(t, "CS_NO_ACTIVITIES_FOUND", "No activities found")} />;
  } else {
    list = (
      <DetailsList
        rows={activities}
        columns={columns}
        rowKey={(activity) => activity.id}
        rowPath={facilityActivityPath}
        cardTitle={(activity) => activityName(activity.activityType)}
      />
    );
  }

  const goToOffset = (nextOffset: number) => setPageOffset(Math.max(0, nextOffset));

  return (
    <div className="space-y-4">
      <DetailsFilterBar
        filters={
          <AssessmentFilterPopover
            categories={[
              {
                key: "activityCode" as const,
                label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"),
                options: masters.map((activity) => ({ code: activity.code, label: activity.name })),
              },
            ]}
            filters={{ activityCode: activityCodes }}
            onChange={(_key, codes) => changeActivityCodes(codes)}
          />
        }
        canClear={activityCodes.length > 0}
        onClearAll={() => changeActivityCodes([])}
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={activitiesQuery.data?.totalCount ?? 0}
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
