import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { ProjectListItem } from "../../types/project";
import { projectStateLabel, projectStatusLabel } from "../../utils/project-labels";
import { pmProjectFieldPlansPath } from "../../utils/paths";

interface ProjectCardListProps {
  projects: ProjectListItem[];
}

/**
 * Phone-width project list: one tappable card per project with the table's fields as "Label: value"
 * lines. Card per the mobile list design: 0.5px Primary_300 border, 12px corners, 16px 12px padding,
 * 8px gaps.
 */
export function ProjectCardList({ projects }: ProjectCardListProps) {
  const { t } = useTranslate();

  const fieldsFor = (project: ProjectListItem) => [
    { key: "state", label: translateOr(t, "PM_PROJECT_INFO_STATE", "State"), value: projectStateLabel(t, project.stateCode) },
    { key: "projectType", label: translateOr(t, "PM_LABEL_PROJECT_TYPE", "Project Type"), value: project.projectType },
    { key: "startDate", label: translateOr(t, "CORE_COMMON_START_DATE", "Start Date"), value: project.startDate },
    { key: "endDate", label: translateOr(t, "CS_END_DATE", "End Date"), value: project.endDate },
    { key: "status", label: translateOr(t, "CORE_COMMON_STATUS", "Status"), value: projectStatusLabel(t, project.status) },
    {
      key: "facilities",
      label: translateOr(t, "PM_LABEL_PROJECT_NO_OF_HFS", "No. of Health Facilities"),
      value: project.healthFacilitiesCount,
    },
  ];

  return (
    <ul className="flex flex-col gap-4">
      {projects.map((project) => (
        <li key={project.id}>
          <Link
            to={pmProjectFieldPlansPath(project.id)}
            className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <span className="truncate text-body-10 text-neutral-950" title={project.name}>
              {project.name}
            </span>
            <dl className="flex flex-col gap-2">
              {fieldsFor(project).map((field) => (
                <div key={field.key} className="flex items-start gap-1">
                  <dt className="shrink-0 text-body-12 text-neutral-500">{field.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{field.value}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
