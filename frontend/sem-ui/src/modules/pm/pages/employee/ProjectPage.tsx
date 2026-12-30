import {
  employeeHomePath,
  extractApiErrorMessage,
  InstallationReportDownloadError,
  installationReportsZipName,
  saveFile,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Skeleton, TopBar, toast } from "@/ui";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useState } from "react";
import { PlanIntroDialog, type PlanIntroText } from "../../components/project/PlanIntroDialog";
import { PlanSection, type PlanSectionProps } from "../../components/project/PlanSection";
import { ProjectInfoCard } from "../../components/project/ProjectInfoCard";
import { useDownloadProjectReports } from "../../hooks/use-download-project-reports";
import { useProject } from "../../hooks/use-project";
import type { PlanKind } from "../../types/plan";
import { hasPmAccess } from "../../utils/access";
import {
  pmAssessmentPlanPath,
  pmCreateAmcPlanPath,
  pmCreateAssessmentPlanPath,
  pmCreateFieldPlanPath,
  pmProjectsPath,
} from "../../utils/paths";

interface SectionConfig extends Omit<PlanSectionProps, "projectId" | "canAdd" | "onAdd"> {
  createPath: string;
  intro: PlanIntroText;
}

/**
 * A project's own page, as installation-ui's: its details, then its assessment plans, field plans
 * and AMCs, each with an Add that first shows what creating one involves.
 */
export function ProjectPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false }) as { projectId: string };
  const projectQuery = useProject(projectId);
  const downloadReports = useDownloadProjectReports();
  const [introKind, setIntroKind] = useState<PlanKind | null>(null);

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const project = projectQuery.data;
  const projectsTitle = translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects");

  const sections: SectionConfig[] = [
    {
      kind: "assessment",
      heading: translateOr(t, "PM_LABEL_ASSESSMENT_PLANS", "Assessment Plans"),
      addLabel: translateOr(t, "PM_ACTION_ADD_ASSESSMENT_PLAN", "Add Assessment Plan"),
      nameLabel: translateOr(t, "ASSESSMENT_PLAN_NAME", "Assessment Plan Name"),
      statusLabel: translateOr(t, "ASSESSMENT_PLAN_STATUS", "Assessment Plan Status"),
      emptyText: translateOr(t, "ES_PM_NO_ASSESSMENT_PLANS", "No assessment plans yet"),
      linkFor: (plan) => ({ to: pmAssessmentPlanPath(projectId, plan.id) }),
      createPath: pmCreateAssessmentPlanPath(projectId),
      intro: {
        titleKey: "PM_BEFORE_CREATING_ASSESSMENT_PLAN_TITLE",
        title: "Before creating an assessment plan",
        subTitleKey: "PM_BEFORE_CREATING_ASSESSMENT_PLAN_SUBTITLE",
        subTitle: "Keep these details ready",
        descriptionKey: "PM_BEFORE_CREATING_ASSESSMENT_PLAN_DESC",
        description: "You will need the following to create an assessment plan.",
      },
    },
    {
      kind: "field",
      heading: translateOr(t, "ES_PM_FIELD_PLANS", "Field Plans"),
      addLabel: translateOr(t, "PM_ACTION_ADD_FIELD_PLAN", "Add Field Plan"),
      nameLabel: translateOr(t, "ES_PM_FIELD_PLAN_NAME", "Field Plan Name"),
      statusLabel: translateOr(t, "ES_PM_FIELD_PLAN_STATUS", "Field Plan Status"),
      emptyText: translateOr(t, "ES_PM_NO_FIELD_PLANS", "No field plans yet"),
      // Opens the field plan in its wizard, as installation-ui does.
      linkFor: (plan) => ({ to: pmCreateFieldPlanPath(projectId), search: { fieldPlanId: plan.id } }),
      createPath: pmCreateFieldPlanPath(projectId),
      intro: {
        titleKey: "PM_BEFORE_CREATING_FIELD_PLAN_TITLE",
        title: "Before creating a field plan",
        subTitleKey: "PM_BEFORE_CREATING_FIELD_PLAN_SUBTITLE",
        subTitle: "Keep these details ready",
        descriptionKey: "PM_BEFORE_CREATING_FIELD_PLAN_DESC",
        description: "You will need the following to create a field plan.",
      },
    },
    {
      kind: "amc",
      heading: translateOr(t, "PM_LABEL_AMCS", "AMCs"),
      addLabel: translateOr(t, "PM_ACTION_ADD_AMC", "Add AMC"),
      nameLabel: translateOr(t, "AMC_PLAN_NAME", "AMC Plan Name"),
      statusLabel: translateOr(t, "AMC_STATUS", "AMC Status"),
      emptyText: translateOr(t, "ES_PM_NO_AMCS", "No AMCs yet"),
      // Opens the AMC plan in its wizard, as installation-ui does.
      linkFor: (plan) => ({ to: pmCreateAmcPlanPath(projectId), search: { amcPlanId: plan.id } }),
      createPath: pmCreateAmcPlanPath(projectId),
      intro: {
        titleKey: "PM_BEFORE_CREATING_AMC_TITLE",
        title: "Before creating an AMC",
        subTitleKey: "PM_BEFORE_CREATING_AMC_SUBTITLE",
        subTitle: "Keep these details ready",
        descriptionKey: "PM_BEFORE_CREATING_AMC_DESC",
        description: "You will need the following to create an AMC.",
      },
    },
  ];
  const introSection = sections.find((section) => section.kind === introKind) ?? null;

  const runDownload = () => {
    downloadReports.mutate(projectId, {
      onSuccess: (zip) => {
        if (!zip) {
          toast.warning(
            translateOr(
              t,
              "PM_NO_APPROVED_INSTALLATION_REPORTS",
              "No approved installation reports are available for this project.",
            ),
          );
          return;
        }
        saveFile(zip, installationReportsZipName(projectId));
      },
      onError: (error) => {
        const apiMessage = error instanceof InstallationReportDownloadError ? undefined : extractApiErrorMessage(error);
        toast.error(
          translateOr(
            t,
            "COMMON_INSTALLATION_REPORT_DOWNLOAD_FAILED",
            "Unable to download installation reports. Please try again.",
          ),
          apiMessage ? { description: apiMessage } : undefined,
        );
      },
    });
  };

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
        <ProjectInfoCard
          project={project}
          isDownloading={downloadReports.isPending}
          onDownloadReports={runDownload}
        />
        {sections.map(({ createPath: _createPath, intro: _intro, ...section }) => (
          <PlanSection
            key={section.kind}
            {...section}
            projectId={projectId}
            canAdd={!project.isDraft}
            onAdd={() => setIntroKind(section.kind)}
          />
        ))}
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={project?.name ?? (projectQuery.isLoading ? "" : "-")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: projectsTitle, to: pmProjectsPath() },
          { label: project?.name ?? projectId },
        ]}
      />

      {body}

      <PlanIntroDialog
        intro={introSection?.intro ?? null}
        onClose={() => setIntroKind(null)}
        onProceed={() => {
          if (!introSection) return;
          setIntroKind(null);
          navigate({ to: introSection.createPath }).catch(() => {});
        }}
      />
    </div>
  );
}
