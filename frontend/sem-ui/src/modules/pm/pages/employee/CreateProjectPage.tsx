import { employeeHomePath, extractApiErrorMessage, tenantId, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, Skeleton, toast, TopBar, WizardProgress } from "@/ui";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { FacilityDataStep } from "../../components/create-project/FacilityDataStep";
import { GeographyDetailsStep } from "../../components/create-project/GeographyDetailsStep";
import { ProjectDetailsStep } from "../../components/create-project/ProjectDetailsStep";
import { ProjectSubmittedDialog } from "../../components/create-project/ProjectSubmittedDialog";
import { ConfirmSubmitProjectDialog, UnsavedChangesDialog } from "../../components/create-project/WizardDialogs";
import {
  FacilityTemplateError,
  useDownloadFacilityTemplate,
  useProjectRecord,
  useProjectTypes,
  useSaveProject,
  useScheduleProject,
  useUploadFacilityData,
  useWizardBoundaries,
} from "../../hooks/use-project-wizard";
import type { CreateProjectRouteSearch } from "../../routes";
import type { GeographyForm, IngestedFile, ProjectDetailsForm } from "../../types/project";
import { hasPmAccess } from "../../utils/access";
import { pmCreateProjectPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";
import {
  boundaryParents,
  buildCreateProjectRequest,
  buildGeographyDetails,
  buildUpdateProjectRequest,
  EMPTY_GEOGRAPHY,
  EMPTY_PROJECT_DETAILS,
  hasProjectChanges,
  isGeographyComplete,
  isProjectDetailsComplete,
  isScheduledProject,
  lockedGeographyCodes,
  PROJECT_WIZARD_STEPS,
  toGeographyForm,
  toProjectDetailsForm,
} from "../../utils/project-wizard";

const isBlank = (details: ProjectDetailsForm, geography: GeographyForm) =>
  Object.values(details).every((field) => !field) && !geography.stateCode;

/**
 * The project wizard: details, then geography, then facility data. The project is saved when the
 * geography step is left (created the first time, updated after), so `?projectId=` appears from
 * step 3 on and a reload picks up from the stored project. Submitting a draft schedules it; a
 * scheduled project is reopened here from its details page to change its end date or add places.
 */
export function CreateProjectPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const search = useSearch({ strict: false }) as CreateProjectRouteSearch;
  const navigate = useNavigate();
  const projectId = search.projectId;
  const step = search.step;

  const recordQuery = useProjectRecord(projectId);
  const record = recordQuery.data ?? null;
  const project = record?.project;
  const savedGeography = project?.additionalDetails?.geographyDetails;
  const scheduled = isScheduledProject(record);
  const projectTypes = useProjectTypes();
  const boundaries = useWizardBoundaries();
  const saveProject = useSaveProject();
  const scheduleProject = useScheduleProject();
  const downloadTemplate = useDownloadFacilityTemplate();
  const uploadFacilityData = useUploadFacilityData();

  const [details, setDetails] = useState<ProjectDetailsForm>(EMPTY_PROJECT_DETAILS);
  const [geography, setGeography] = useState<GeographyForm>(EMPTY_GEOGRAPHY);
  const [file, setFile] = useState<IngestedFile | null>(null);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; name: string; updated: boolean } | null>(null);

  // The form starts from the stored project once per project; later refetches don't overwrite edits.
  const loadedProjectId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (project && loadedProjectId.current !== project.id) {
      loadedProjectId.current = project.id;
      setDetails(toProjectDetailsForm(project));
      setGeography(toGeographyForm(project));
    }
  }, [project]);

  function goTo(nextStep: number, nextProjectId = projectId) {
    // The uploaded file belongs to step 3's visit, as in installation-ui.
    if (nextStep !== 3) setFile(null);
    void navigate({
      to: pmCreateProjectPath(),
      search: { projectId: nextProjectId, step: nextStep },
      replace: true,
    });
  }

  // A step can't be reached before the ones it builds on: facility data needs the saved project,
  // and geography needs the details, which a reload of an unsaved project has lost.
  const furthestStep = projectId ? PROJECT_WIZARD_STEPS : isProjectDetailsComplete(details) ? 2 : 1;
  useEffect(() => {
    if (step > furthestStep) goTo(furthestStep);
  }, [step, furthestStep]);

  if (!hasPmAccess(user?.roles)) return null;

  const stepTitles = [
    translateOr(t, "PM_CREATE_PROJECT_HEAD_PROJECT_DETAILS", "Project Details"),
    translateOr(t, "PM_CREATE_PROJECT_HEAD_GEOGRAPHY_DETAILS", "Geography Details"),
    translateOr(t, "PM_CREATE_PROJECT_HEAD_FACILITY_DATA", "Facility Data"),
  ];
  const pageTitle = scheduled
    ? translateOr(t, "ES_PM_EDIT_PROJECT", "Edit Project")
    : translateOr(t, "ES_PM_CREATE_PROJECT", "Create Project");
  const somethingWrong = (error: unknown) =>
    extractApiErrorMessage(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
  const nameOf = (code: string) => boundaryLabel(t, code);
  const busy =
    saveProject.isPending || scheduleProject.isPending || downloadTemplate.isPending || uploadFacilityData.isPending;

  async function saveAndContinue() {
    if (!hasProjectChanges(project, details, geography)) {
      goTo(3);
      return;
    }
    const parents = boundaryParents(boundaries.data, savedGeography);
    const geographyDetails = buildGeographyDetails(geography, parents, nameOf(geography.stateCode), savedGeography);
    try {
      const saved = await saveProject.mutateAsync(
        project
          ? buildUpdateProjectRequest(project, details, geographyDetails, tenantId())
          : buildCreateProjectRequest(details, geographyDetails, tenantId()),
      );
      toast.success(
        project
          ? translateOr(t, "PM_TOAST_DRAFT_PROJECT_UPDATION_SUCCESS", "Project updated")
          : translateOr(t, "PM_TOAST_DRAFT_PROJECT_CREATION_SUCCESS", "Draft project created"),
      );
      goTo(3, saved.id);
    } catch (error) {
      toast.error(
        project
          ? translateOr(t, "PM_TOAST_DRAFT_PROJECT_UPDATION_ERROR", "Couldn't update the project")
          : translateOr(t, "PM_TOAST_DRAFT_PROJECT_CREATION_ERROR", "Couldn't create the project"),
        { description: somethingWrong(error) },
      );
    }
  }

  async function submit() {
    if (!projectId) return;
    if (!scheduled) {
      try {
        await scheduleProject.mutateAsync(projectId);
      } catch (error) {
        toast.error(translateOr(t, "PM_TOAST_DRAFT_PROJECT_WORKFLOW_UPDATE_ERROR", "Couldn't submit the project"), {
          description: somethingWrong(error),
        });
        return;
      }
    }
    setConfirmOpen(false);
    setSubmitted({ id: projectId, name: project?.name ?? projectId, updated: scheduled });
  }

  function next() {
    if (step === 1) goTo(2);
    else if (step === 2) void saveAndContinue();
    else if (scheduled) void submit();
    else setConfirmOpen(true);
  }

  function leaveWizard() {
    if (window.history.length > 1) router.history.back();
    else void navigate({ to: pmProjectsPath() });
  }

  function back() {
    if (step === 1) {
      const unsaved = project ? hasProjectChanges(project, details, geography) : !isBlank(details, geography);
      if (unsaved) setPendingLeave(() => leaveWizard);
      else leaveWizard();
    } else if (step === 2) {
      goTo(1);
    } else if (file) {
      setPendingLeave(() => () => goTo(2));
    } else {
      goTo(2);
    }
  }

  async function upload(picked: File) {
    if (!projectId) return;
    try {
      const result = await uploadFacilityData.mutateAsync({ file: picked, projectId });
      setFile(result);
      if (result.errorCount === 0) {
        toast.success(translateOr(t, "PM_TOAST_FACILITY_DATA_UPLOAD_SUCCESS", "Facility data uploaded"));
      }
    } catch (error) {
      setFile(null);
      if (error instanceof FacilityTemplateError) {
        toast.error(
          error.message ||
            translateOr(t, "PM_TOAST_FACILITY_DATA_UPLOAD_TEMPLATE_ERROR", "The file is not the facility template"),
        );
      } else {
        toast.error(translateOr(t, "PM_TOAST_FACILITY_DATA_UPLOAD_ERROR", "Couldn't upload the facility data"), {
          description: somethingWrong(error),
        });
      }
    }
  }

  async function download() {
    if (!projectId || !savedGeography) return;
    try {
      await downloadTemplate.mutateAsync({ projectId, geography: savedGeography, nameOf });
      toast.success(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_SUCCESS", "Template downloaded"));
    } catch (error) {
      toast.error(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_ERROR", "Couldn't download the template"), {
        description: somethingWrong(error),
      });
    }
  }

  const breadcrumbs = [
    { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
    { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
    ...(project?.name && projectId ? [{ label: project.name, to: pmProjectFieldPlansPath(projectId) }] : []),
    { label: pageTitle },
  ];

  let body;
  if (projectId && recordQuery.isLoading) {
    body = <Skeleton className="h-64 w-full" />;
  } else if (projectId && (recordQuery.isError || !record)) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {recordQuery.isError
          ? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.")
          : translateOr(t, "ES_PM_PROJECT_NOT_FOUND", "Project not found")}
      </p>
    );
  } else if (step === 1) {
    body = (
      <ProjectDetailsStep
        value={details}
        onChange={setDetails}
        projectTypes={projectTypes.data ?? []}
        projectTypesLoading={projectTypes.isLoading}
        lockProjectType={Boolean(project?.projectType)}
        lockJustificationCode={Boolean(project?.additionalDetails?.justificationCode)}
        lockStartDate={scheduled}
      />
    );
  } else if (step === 2) {
    body = (
      <GeographyDetailsStep
        value={geography}
        onChange={setGeography}
        hierarchy={boundaries.data}
        loading={boundaries.isLoading}
        saved={savedGeography}
        lockState={Boolean(savedGeography?.state?.code)}
        locked={lockedGeographyCodes(record)}
      />
    );
  } else {
    body = (
      <FacilityDataStep
        onDownloadTemplate={() => void download()}
        downloading={downloadTemplate.isPending}
        onUpload={(picked) => void upload(picked)}
        onInvalidFile={() =>
          toast.error(
            translateOr(t, "ES_PM_INVALID_FACILITY_FILE", "Upload the facility template as a .csv, .xls or .xlsx file"),
          )
        }
        uploading={uploadFacilityData.isPending}
        file={file}
        onRemove={() => setFile(null)}
        required={!scheduled}
      />
    );
  }

  const canContinue =
    step === 1
      ? isProjectDetailsComplete(details)
      : step === 2
        ? isGeographyComplete(geography)
        : scheduled || (file !== null && file.errorCount === 0);
  const ready = !projectId || Boolean(record);

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar title={pageTitle} breadcrumbs={breadcrumbs} />

      <WizardProgress step={step} total={PROJECT_WIZARD_STEPS} title={stepTitles[step - 1]} />

      {body}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" size="lg" onClick={back} disabled={busy}>
          {translateOr(t, "CORE_COMMON_BACK", "Back")}
        </Button>
        <Button
          type="button"
          size="lg"
          onClick={next}
          disabled={!ready || !canContinue || busy}
          loading={saveProject.isPending}
        >
          {step === PROJECT_WIZARD_STEPS
            ? translateOr(t, "CORE_COMMON_SUBMIT", "Submit")
            : translateOr(t, "CORE_COMMON_NEXT", "Next")}
        </Button>
      </div>

      <UnsavedChangesDialog
        open={pendingLeave !== null}
        onCancel={() => setPendingLeave(null)}
        onContinue={() => {
          pendingLeave?.();
          setPendingLeave(null);
        }}
      />
      <ProjectSubmittedDialog
        projectName={submitted?.name ?? null}
        updated={submitted?.updated ?? false}
        actions={
          submitted ? (
            <>
              <Button variant="outline" size="lg" onClick={() => void navigate({ to: employeeHomePath() })}>
                {translateOr(t, "ES_PM_GO_TO_HOME", "Go to home")}
              </Button>
              <Button size="lg" onClick={() => void navigate({ to: pmProjectFieldPlansPath(submitted.id) })}>
                {translateOr(t, "PM_LABEL_MANAGE_PROJECT", "Manage Project")}
              </Button>
            </>
          ) : null
        }
      />
      <ConfirmSubmitProjectDialog
        open={confirmOpen}
        isSubmitting={scheduleProject.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void submit()}
      />
    </div>
  );
}
