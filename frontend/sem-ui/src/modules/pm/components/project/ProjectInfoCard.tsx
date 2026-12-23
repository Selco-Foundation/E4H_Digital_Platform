import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";
import { Link } from "@tanstack/react-router";
import { Download, Pencil } from "lucide-react";
import type { ProjectDetail } from "../../types/project";
import { projectStateLabel, projectStatusLabel } from "../../utils/project-labels";
import { pmProjectDetailsPath } from "../../utils/paths";

interface ProjectInfoCardProps {
  project: ProjectDetail;
  isDownloading: boolean;
  onDownloadReports: () => void;
}

/**
 * The project's summary above its plans, as installation-ui's info card: type, status and dates
 * beside the state and how many districts and blocks it covers. Edit opens the project's details;
 * Download Reports saves its approved installation reports.
 */
export function ProjectInfoCard({ project, isDownloading, onDownloadReports }: ProjectInfoCardProps) {
  const { t } = useTranslate();
  const selected = translateOr(t, "CORE_COMMON_SELECTED", "selected");

  const columns = [
    [
      {
        key: "type",
        label: translateOr(t, "PM_PROJECT_INFO_TYPE_OF_PROJECT", "Type of Project"),
        value: project.projectType,
      },
      {
        key: "status",
        label: translateOr(t, "PM_PROJECT_INFO_PROJECT_STATUS", "Project Status"),
        value: projectStatusLabel(t, project.status),
      },
      {
        key: "dates",
        label: translateOr(t, "PM_PROJECT_INFO_PROJECT_DATES", "Project Dates"),
        value: `${project.startDate} - ${project.endDate}`,
      },
    ],
    [
      { key: "state", label: translateOr(t, "PM_PROJECT_INFO_STATE", "State"), value: projectStateLabel(t, project.stateCode) },
      {
        key: "districts",
        label: translateOr(t, "PM_PROJECT_INFO_DISTRICTS", "District(s)"),
        value: `${project.districtsCount} ${selected}`,
      },
      {
        key: "blocks",
        label: translateOr(t, "PM_PROJECT_INFO_BLOCKS", "Block(s)"),
        value: `${project.blocksCount} ${selected}`,
      },
    ],
  ];

  return (
    // The table cards' look: white, 12px corners, default shadow.
    <section className="space-y-6 rounded-xl bg-neutral-25 p-6 shadow-default">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-body-8 text-neutral-950">
          {translateOr(t, "PM_PROJECT_PROJECT_DETAILS", "Project Details")}
        </h2>
        {/* Secondary Medium buttons. */}
        <div className="flex flex-wrap gap-3">
          <Button asChild variant="outline" size="lg">
            <Link to={pmProjectDetailsPath(project.id)}>
              <Pencil aria-hidden="true" />
              {translateOr(t, "ES_PM_EDIT", "Edit")}
            </Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={isDownloading}
            aria-busy={isDownloading}
            onClick={onDownloadReports}
          >
            <Download aria-hidden="true" />
            {isDownloading
              ? translateOr(t, "ES_PM_DOWNLOADING_REPORTS", "Downloading...")
              : translateOr(t, "COMMON_DOWNLOAD_REPORTS", "Download Reports")}
          </Button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
        {columns.map((items, index) => (
          <dl key={index} className="space-y-4">
            {items.map((item) => (
              <div key={item.key}>
                {/* As the plan info card: Neutral_700 label, 14px medium Neutral_950 value. */}
                <dt className="text-body-9 text-neutral-700">{item.label}</dt>
                <dd className="text-body-10 text-neutral-950">{item.value}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
    </section>
  );
}
