import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { LoadingCard, MessageCard, TopBar } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { ActivityInfoCard } from "../../components/activity/ActivityInfoCard";
import { AssetTypeCard } from "../../components/activity/AssetTypeCard";
import { AuditTrailCard } from "../../components/activity/AuditTrailCard";
import { CompletionReportCard } from "../../components/activity/CompletionReportCard";
import { useActivityReport, useAssetPhotos } from "../../hooks/use-activity-report";
import { useAssets } from "../../hooks/use-assets";
import { groupByType } from "../../utils/assets";
import { facilitiesPath, facilityPath } from "../../utils/paths";

/** The report of one activity at a facility: its review history, what was installed, and its files. */
export function ActivityDetailPage() {
  const { t } = useTranslate();
  const { facilityId = "", activityId = "" } = useParams({ strict: false });
  const report = useActivityReport(activityId);
  const assets = useAssets({ activityFacilityID: activityId });
  const { data: photos } = useAssetPhotos(assets.data);

  const facilityName = report.data?.summary.facilityName || facilityId;
  const files = report.data?.files ?? [];
  const completionReport = files.find((file) => file.kind === "completionReport");

  let content;
  if (report.isLoading || assets.isLoading) {
    content = <LoadingCard />;
  } else if (report.isError || assets.isError) {
    content = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!report.data) {
    content = <MessageCard>{translateOr(t, "CS_NO_ACTIVITIES_FOUND", "No activities found")}</MessageCard>;
  } else {
    content = (
      <>
        <ActivityInfoCard summary={report.data.summary} />
        {report.data.auditTrail.length ? <AuditTrailCard steps={report.data.auditTrail} /> : null}
        {groupByType(assets.data ?? []).map((group) => (
          <AssetTypeCard
            key={group[0].type}
            assets={group}
            photos={photos}
            files={files.filter((file) => file.assetType === group[0].type)}
          />
        ))}
        {completionReport ? (
          <CompletionReportCard
            report={completionReport}
            supporting={files.filter((file) => file.kind === "supporting")}
            facilityName={facilityName}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={facilityName}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CS_COMMON_FACILITIES", "Facilities"), to: facilitiesPath() },
          { label: facilityName, to: facilityPath(facilityId) },
          { label: report.data?.summary.activityType || translateOr(t, "ACTIVITY", "Activity") },
        ]}
      />
      {content}
    </div>
  );
}
