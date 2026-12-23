import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, Skeleton, TopBar } from "@/ui";
import { Link, useParams } from "@tanstack/react-router";
import { FileSpreadsheet, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { useProject } from "../../hooks/use-project";
import { hasPmAccess } from "../../utils/access";
import { pmCreateProjectPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";
import { projectStateLabel } from "../../utils/project-labels";

interface DetailsCardProps {
  title: string;
  /** The project wizard's step this card's Edit opens. */
  step: number;
  projectId: string;
  children: ReactNode;
}

/** One part of the project, with an Edit into the wizard step that sets it. */
function DetailsCard({ title, step, projectId, children }: DetailsCardProps) {
  const { t } = useTranslate();

  return (
    // The table cards' look: white, 12px corners, default shadow.
    <section className="space-y-6 rounded-xl bg-neutral-25 p-6 shadow-default">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-body-8 text-neutral-950">{title}</h2>
        {/* Secondary Medium button. */}
        <Button asChild variant="outline" size="lg">
          <Link to={pmCreateProjectPath()} search={{ projectId, step }}>
            <Pencil aria-hidden="true" />
            {translateOr(t, "ES_PM_EDIT", "Edit")}
          </Link>
        </Button>
      </div>
      {children}
    </section>
  );
}

function Fields({ items }: { items: Array<{ key: string; label: string; value: string }> }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div key={item.key}>
          {/* As the plan info card: Neutral_700 label, 14px medium Neutral_950 value. */}
          <dt className="text-body-9 text-neutral-700">{item.label}</dt>
          <dd className="text-body-10 wrap-anywhere text-neutral-950">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * A project's details, as installation-ui's: its details, its geography and, once it has left
 * draft, the facility data file it was created from. Each part's Edit reopens the project wizard
 * on the step that sets it.
 */
export function ProjectDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const { projectId } = useParams({ strict: false }) as { projectId: string };
  const projectQuery = useProject(projectId);

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const project = projectQuery.data;
  const detailsTitle = translateOr(t, "CS_COMMON_DETAILS", "Details");
  const selected = translateOr(t, "CORE_COMMON_SELECTED", "selected");

  const message = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let body;
  if (projectQuery.isLoading) {
    body = (
      <div className="rounded-xl bg-neutral-25 p-6 shadow-default">
        <Skeleton className="h-40 w-full" />
      </div>
    );
  } else if (projectQuery.isError) {
    body = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (!project) {
    body = message(translateOr(t, "ES_PM_PROJECT_NOT_FOUND", "Project not found"));
  } else {
    body = (
      <>
        <DetailsCard
          title={translateOr(t, "PM_PROJECT_PROJECT_DETAILS", "Project Details")}
          step={1}
          projectId={project.id}
        >
          <Fields
            items={[
              {
                key: "type",
                label: translateOr(t, "PM_PROJECT_INFO_TYPE_OF_PROJECT", "Type of Project"),
                value: project.projectType,
              },
              {
                key: "dates",
                label: translateOr(t, "PM_PROJECT_INFO_PROJECT_DATES", "Project Dates"),
                value: `${project.startDate} - ${project.endDate}`,
              },
              {
                key: "justification",
                label: translateOr(t, "PM_PROJECT_INFO_JUSTIFICATION_CODE", "Justification Code"),
                value: project.justificationCode,
              },
            ]}
          />
        </DetailsCard>
        <DetailsCard
          title={translateOr(t, "PM_PROJECT_INFO_GEOGRAPHY_DETAILS", "Geography Details")}
          step={2}
          projectId={project.id}
        >
          <Fields
            items={[
              {
                key: "state",
                label: translateOr(t, "PM_PROJECT_INFO_STATE", "State"),
                value: projectStateLabel(t, project.stateCode),
              },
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
            ]}
          />
        </DetailsCard>
        {project.isDraft ? null : (
          <DetailsCard
            title={translateOr(t, "PM_PROJECT_INFO_FACILITY_DATA", "Facility Data")}
            step={3}
            projectId={project.id}
          >
            {/* The style guide's accordion box: Neutral_50 fill, 1px Neutral_200 border, 8px corners,
                16px padding. */}
            <div className="flex w-fit max-w-full items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
              <FileSpreadsheet className="size-6 shrink-0 text-success-100" aria-hidden="true" />
              <span className="truncate text-body-10 text-neutral-950">{`${project.name}.xlsx`}</span>
            </div>
          </DetailsCard>
        )}
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={detailsTitle}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
          { label: project?.name ?? projectId, to: pmProjectFieldPlansPath(projectId) },
          { label: detailsTitle },
        ]}
      />
      {body}
    </div>
  );
}
