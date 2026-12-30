import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ProjectListItem, ProjectSortField, SortDirection } from "../../types/project";
import { projectStateLabel, projectStatusLabel } from "../../utils/project-labels";
import { pmProjectFieldPlansPath } from "../../utils/paths";

export interface ProjectSort {
  sortBy?: ProjectSortField;
  sortDirection: SortDirection;
}

interface ProjectTableProps {
  projects: ProjectListItem[];
  sort: ProjectSort;
  onSortChange: (field: ProjectSortField) => void;
}

// Every cell stays on one line, so header and rows keep the design's 40px height.
const HEADER_CELL = "h-10 px-5 py-0 text-left text-body-13 whitespace-nowrap text-neutral-950";
const BODY_CELL = "px-5 py-0 align-middle whitespace-nowrap";
// Free-text values (name, state, type) stop growing their column here and end in "…", full text on
// hover. Not a style guide value: it only keeps one long value from pushing the table into a scroll.
const LONG_TEXT = "block max-w-60 truncate";

interface Column {
  key: string;
  label: string;
  sortField?: ProjectSortField;
}

/**
 * The style guide's table: a white card (12px corners, default shadow, 24px 16px padding), a white
 * 40px header and 40px rows with 12px 20px cells and 12px text, every other row Primary_50 starting
 * with the first. Columns size to their content. A row opens the project. Start and End Date sort
 * on the server, as in installation-ui.
 */
export function ProjectTable({ projects, sort, onSortChange }: ProjectTableProps) {
  const { t } = useTranslate();
  const navigate = useNavigate();

  const columns: Column[] = [
    { key: "name", label: translateOr(t, "PM_LABEL_PROJECT_NAME", "Project Name") },
    { key: "state", label: translateOr(t, "PM_PROJECT_INFO_STATE", "State") },
    { key: "projectType", label: translateOr(t, "PM_LABEL_PROJECT_TYPE", "Project Type") },
    {
      key: "startDate",
      label: translateOr(t, "CORE_COMMON_START_DATE", "Start Date"),
      sortField: "startDate",
    },
    { key: "endDate", label: translateOr(t, "CS_END_DATE", "End Date"), sortField: "endDate" },
    { key: "status", label: translateOr(t, "CORE_COMMON_STATUS", "Status") },
    {
      key: "facilities",
      label: translateOr(t, "PM_LABEL_PROJECT_NO_OF_HFS", "No. of Health Facilities"),
    },
  ];

  const sortIcon = (field: ProjectSortField) => {
    if (sort.sortBy !== field) {
      return <ArrowUpDown className="size-4" aria-hidden="true" />;
    }
    return sort.sortDirection === "DESC" ? (
      <ArrowDown className="size-4" aria-hidden="true" />
    ) : (
      <ArrowUp className="size-4" aria-hidden="true" />
    );
  };

  const ariaSort = (field?: ProjectSortField) => {
    if (!field || sort.sortBy !== field) {
      return undefined;
    }
    return sort.sortDirection === "DESC" ? "descending" : "ascending";
  };

  return (
    <div className="overflow-x-auto rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
      {/* Auto layout: each column is as wide as its longest value; spare width is shared out. */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={HEADER_CELL} aria-sort={ariaSort(column.sortField)}>
                {column.sortField ? (
                  <button
                    type="button"
                    className="inline-flex cursor-pointer items-center gap-1 hover:text-primary-500"
                    onClick={() => onSortChange(column.sortField!)}
                  >
                    {column.label}
                    {sortIcon(column.sortField)}
                  </button>
                ) : (
                  column.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {projects.map((project, index) => {
            const path = pmProjectFieldPlansPath(project.id);
            const stateLabel = projectStateLabel(t, project.stateCode);
            return (
              <tr
                key={project.id}
                className={cn(
                  "h-10 cursor-pointer text-body-12 text-neutral-950 hover:bg-primary-100",
                  index % 2 === 0 && "bg-primary-50",
                )}
                onClick={() => {
                  navigate({ to: path }).catch(() => {});
                }}
              >
                <td className={BODY_CELL}>
                  <Link
                    to={path}
                    title={project.name}
                    className={cn(LONG_TEXT, "hover:text-primary-500 hover:underline")}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {project.name}
                  </Link>
                </td>
                <td className={BODY_CELL}>
                  <span className={LONG_TEXT} title={stateLabel}>
                    {stateLabel}
                  </span>
                </td>
                <td className={BODY_CELL}>
                  <span className={LONG_TEXT} title={project.projectType}>
                    {project.projectType}
                  </span>
                </td>
                <td className={BODY_CELL}>{project.startDate}</td>
                <td className={BODY_CELL}>{project.endDate}</td>
                <td className={BODY_CELL}>{projectStatusLabel(t, project.status)}</td>
                <td className={BODY_CELL}>{project.healthFacilitiesCount}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
