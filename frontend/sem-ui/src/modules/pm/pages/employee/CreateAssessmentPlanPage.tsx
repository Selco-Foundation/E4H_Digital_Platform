import {
  employeeHomePath,
  extractApiErrorMessage,
  tenantId,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, Skeleton, toast, TopBar, WizardProgress } from "@/ui";
import { useNavigate, useParams, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AssessmentDetailsStep } from "../../components/create-assessment-plan/AssessmentDetailsStep";
import {
  AssessmentPlanSubmittedDialog,
  ConfirmSubmitAssessmentPlanDialog,
} from "../../components/create-assessment-plan/AssessmentPlanDialogs";
import { ActivityDetailsStep } from "../../components/create-field-plan/ActivityDetailsStep";
import { FacilityDataStep } from "../../components/create-project/FacilityDataStep";
import { UnsavedChangesDialog } from "../../components/create-project/WizardDialogs";
import {
  useAssessmentPlanRecord,
  useDownloadAssessmentTemplate,
  useSaveAssessmentPlan,
  useUploadAssessmentFacilityData,
} from "../../hooks/use-assessment-plan-wizard";
import { useActivityMasters, useAssignableUsers } from "../../hooks/use-field-plan-wizard";
import { FacilityTemplateError, usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import type { CreateAssessmentPlanRouteSearch } from "../../routes";
import type { AssessmentDetailsForm } from "../../types/assessment-plan";
import type { AssignmentErrors, AssignmentField, AssignmentRow } from "../../types/field-plan";
import type { IngestedFile } from "../../types/project";
import { hasPmAccess } from "../../utils/access";
import {
  ASSESSMENT_ACTIVITY_CODE,
  ASSESSMENT_FILE_TYPES,
  ASSESSMENT_PLAN_WIZARD_STEPS,
  ASSESSOR_FIELDS,
  assessorSignature,
  buildAssessors,
  buildCreateAssessmentPlanRequest,
  buildSubmitAssessmentPlanRequest,
  buildUpdateAssessmentPlanRequest,
  EMPTY_ASSESSMENT_DETAILS,
  hasAssessmentDetailsChanges,
  isAssessmentDetailsComplete,
  isDraftAssessmentPlan,
  lockedAssessmentCodes,
  toAssessmentDetailsForm,
  toAssessorRows,
  validateAssessors,
} from "../../utils/assessment-plan-wizard";
import { emptyAssignmentRow, hasEveryRole, removeAssignmentRow, updateAssignmentRow } from "../../utils/field-plan-wizard";
import { pmCreateAssessmentPlanPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";
import { isScheduledProject, toDateInput } from "../../utils/project-wizard";

const isBlankDetails = (details: AssessmentDetailsForm) =>
  !details.name.trim() &&
  !details.districtCodes.length &&
  !details.blockCodes.length &&
  !details.startDate &&
  !details.endDate;

const ASSESSMENT_ACTIVITY_CODES = [ASSESSMENT_ACTIVITY_CODE];

/**
 * The assessment plan wizard: details, facility data, then who assesses. The plan is saved as a
 * draft on leaving the first step, so `?assessmentId=` appears from step 2 on and a reload picks up
 * from the stored plan. Submitting a draft activates it with its assessors; an active plan is
 * reopened here to change its dates, add places or change its assessors.
 */
export function CreateAssessmentPlanPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false }) as { projectId: string };
  const search = useSearch({ strict: false }) as CreateAssessmentPlanRouteSearch;
  const assessmentId = search.assessmentId;
  const step = search.step;

  const projectQuery = useProjectRecord(projectId);
  const jurisdiction = usePmJurisdictionScope();
  const project = projectQuery.data?.project;
  const projectGeography = project?.additionalDetails?.geographyDetails;
  const planQuery = useAssessmentPlanRecord(assessmentId);
  const plan = planQuery.data ?? null;
  const draft = isDraftAssessmentPlan(plan);
  const activityMasters = useActivityMasters();
  const assignableUsers = useAssignableUsers();

  const savePlan = useSaveAssessmentPlan();
  const downloadTemplate = useDownloadAssessmentTemplate();
  const uploadFacilityData = useUploadAssessmentFacilityData();

  const [details, setDetails] = useState<AssessmentDetailsForm>(EMPTY_ASSESSMENT_DETAILS);
  const [file, setFile] = useState<IngestedFile | null>(null);
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [savedSignature, setSavedSignature] = useState("");
  const [rowErrors, setRowErrors] = useState<AssignmentErrors>({});
  const [rowsReady, setRowsReady] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState<{ name: string; updated: boolean } | null>(null);

  // The form starts from the stored plan once per plan; later refetches don't overwrite edits.
  const loadedPlanId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (plan && loadedPlanId.current !== plan.id) {
      loadedPlanId.current = plan.id;
      setDetails(toAssessmentDetailsForm(plan));
    }
  }, [plan]);

  const users = assignableUsers.data?.users ?? [];

  // The assessor table starts from the stored assessors, once the users they name are known too.
  useEffect(() => {
    if (step !== 3 || rowsReady || !plan || planQuery.isFetching || !assignableUsers.isSuccess) return;
    const initial = toAssessorRows(plan.assessors ?? [], assignableUsers.data.users);
    setRows(initial);
    setSavedSignature(assessorSignature(initial));
    setRowErrors({});
    setRowsReady(true);
  }, [step, rowsReady, plan, planQuery.isFetching, assignableUsers.isSuccess, assignableUsers.data]);

  function goTo(nextStep: number, nextAssessmentId = assessmentId) {
    // A file picked in the facility step belongs to that visit, as in installation-ui.
    if (nextStep !== 2) setFile(null);
    if (nextStep !== 3) setRowsReady(false);
    void navigate({
      to: pmCreateAssessmentPlanPath(projectId),
      search: { assessmentId: nextAssessmentId, step: nextStep },
      replace: true,
    });
  }

  // Every step after the first needs the saved plan.
  const furthestStep = assessmentId ? ASSESSMENT_PLAN_WIZARD_STEPS : 1;
  useEffect(() => {
    if (step > furthestStep) goTo(furthestStep);
  }, [step, furthestStep]);

  if (!hasPmAccess(user?.roles)) return null;

  const stepTitles = [
    translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_ASSESSMENT_DETAILS", "Assessment Details"),
    translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_FACILITY_DATA", "Facility Data"),
    translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_ACTIVITY_DETAILS", "Activity Details"),
  ];
  const pageTitle =
    plan && !draft
      ? translateOr(t, "ES_PM_EDIT_ASSESSMENT_PLAN", "Edit Assessment Plan")
      : translateOr(t, "ES_PM_CREATE_ASSESSMENT_PLAN", "Create Assessment Plan");
  const somethingWrong = (error: unknown) =>
    extractApiErrorMessage(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
  const nameOf = (code: string) => boundaryLabel(t, code);
  const hasSavedFacilities = (plan?.healthFacilityCount ?? 0) > 0;
  const submitting = savePlan.isPending && step === 3;
  const busy = savePlan.isPending || downloadTemplate.isPending || uploadFacilityData.isPending;

  async function saveDetailsAndContinue() {
    if (!hasAssessmentDetailsChanges(plan, details)) {
      goTo(2);
      return;
    }
    const stateCode = projectGeography?.state?.code ?? "";
    try {
      const saved = await savePlan.mutateAsync(
        plan
          ? buildUpdateAssessmentPlanRequest(plan, details, stateCode)
          : buildCreateAssessmentPlanRequest(details, projectId, stateCode, tenantId()),
      );
      toast.success(
        plan
          ? translateOr(t, "PM_TOAST_DRAFT_ASSESSMENT_PLAN_UPDATION_SUCCESS", "Assessment plan updated")
          : translateOr(t, "PM_TOAST_DRAFT_ASSESSMENT_PLAN_CREATION_SUCCESS", "Draft assessment plan created"),
      );
      goTo(2, saved.id);
    } catch (error) {
      toast.error(
        plan
          ? translateOr(t, "PM_TOAST_DRAFT_ASSESSMENT_PLAN_UPDATION_ERROR", "Couldn't update the assessment plan")
          : translateOr(t, "PM_TOAST_DRAFT_ASSESSMENT_PLAN_CREATION_ERROR", "Couldn't create the assessment plan"),
        { description: somethingWrong(error) },
      );
    }
  }

  async function downloadFacilityTemplate() {
    if (!plan) return;
    try {
      await downloadTemplate.mutateAsync({ projectId, plan, projectGeography, nameOf });
      toast.success(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_SUCCESS", "Template downloaded"));
    } catch (error) {
      toast.error(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_ERROR", "Couldn't download the template"), {
        description: somethingWrong(error),
      });
    }
  }

  async function uploadFacilities(picked: File) {
    if (!assessmentId) return;
    try {
      const result = await uploadFacilityData.mutateAsync({ file: picked, planId: assessmentId, projectId });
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

  /** Checks the table; false, with the problem shown, when it can't be submitted. */
  function checkAssessors(): boolean {
    const { errors, hasMissing, hasDuplicateRole } = validateAssessors(rows);
    setRowErrors(errors);
    if (hasMissing) {
      toast.error(translateOr(t, "ES_PM_FILL_HIGHLIGHTED_FIELDS", "Fill in the highlighted fields"));
      return false;
    }
    if (hasDuplicateRole) {
      toast.error(translateOr(t, "ES_PM_ASSESSOR_ROLE_TWICE", "Give each role to one person only"));
      return false;
    }
    if (!hasEveryRole(rows, ASSESSMENT_ACTIVITY_CODES, activityMasters.data ?? [])) {
      toast.error(
        translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_ROLES_PRESENCE_ERROR", "Assign every role the activity needs"),
      );
      return false;
    }
    return true;
  }

  async function submit() {
    if (!plan) return;
    try {
      await savePlan.mutateAsync(buildSubmitAssessmentPlanRequest(plan, buildAssessors(rows)));
      setConfirmOpen(false);
      setSubmitted({ name: plan.name ?? plan.id, updated: !draft });
    } catch (error) {
      toast.error(
        draft
          ? translateOr(t, "PM_TOAST_ASSESSMENT_PLAN_SUBMIT_CREATE_ERROR", "Couldn't submit the assessment plan")
          : translateOr(t, "PM_TOAST_ASSESSMENT_PLAN_SUBMIT_UPDATE_ERROR", "Couldn't update the assessment plan"),
        { description: somethingWrong(error) },
      );
    }
  }

  function next() {
    if (step === 1) void saveDetailsAndContinue();
    else if (step === 2) goTo(3);
    else if (!checkAssessors()) return;
    else if (draft) setConfirmOpen(true);
    else void submit();
  }

  function leaveWizard() {
    if (window.history.length > 1) router.history.back();
    else void navigate({ to: pmProjectFieldPlansPath(projectId) });
  }

  function back() {
    if (step === 1) {
      const unsaved = plan ? hasAssessmentDetailsChanges(plan, details) : !isBlankDetails(details);
      if (unsaved) setPendingLeave(() => leaveWizard);
      else leaveWizard();
    } else if (step === 3 && assessorSignature(rows) !== savedSignature) {
      setPendingLeave(() => () => goTo(2));
    } else {
      goTo(step - 1);
    }
  }

  function changeRow(key: string, field: AssignmentField, value: string) {
    setRows((current) => current.map((row) => (row.key === key ? updateAssignmentRow(row, field, value, users) : row)));
    setRowErrors((current) => {
      if (!current[key]?.[field]) return current;
      const { [field]: _cleared, ...rest } = current[key];
      return { ...current, [key]: rest };
    });
  }

  const breadcrumbs = [
    { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
    { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
    ...(project?.name ? [{ label: project.name, to: pmProjectFieldPlansPath(projectId) }] : []),
    { label: plan?.name ?? pageTitle },
  ];

  const loading = projectQuery.isLoading || (Boolean(assessmentId) && planQuery.isLoading);
  const failed = projectQuery.isError || (Boolean(assessmentId) && planQuery.isError);
  const projectReady = isScheduledProject(projectQuery.data);

  let body;
  if (loading) {
    body = <Skeleton className="h-64 w-full" />;
  } else if (failed || !project || (assessmentId && !plan)) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {failed
          ? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.")
          : !project
            ? translateOr(t, "ES_PM_PROJECT_NOT_FOUND", "Project not found")
            : translateOr(t, "ES_PM_ASSESSMENT_PLAN_NOT_FOUND", "Assessment plan not found")}
      </p>
    );
  } else if (!projectReady) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {translateOr(t, "ES_PM_PROJECT_NOT_SCHEDULED_FOR_ASSESSMENT", "Submit the project before adding assessment plans to it.")}
      </p>
    );
  } else if (step === 1) {
    body = (
      <AssessmentDetailsStep
        value={details}
        onChange={setDetails}
        projectGeography={projectGeography}
        jurisdiction={jurisdiction}
        projectStartDate={toDateInput(project.startDate)}
        projectEndDate={toDateInput(project.endDate)}
        locked={lockedAssessmentCodes(plan)}
      />
    );
  } else if (step === 2) {
    body = (
      <FacilityDataStep
        onDownloadTemplate={() => void downloadFacilityTemplate()}
        downloading={downloadTemplate.isPending}
        onUpload={(picked) => void uploadFacilities(picked)}
        onInvalidFile={() =>
          toast.error(
            translateOr(t, "ES_PM_INVALID_ASSESSMENT_FACILITY_FILE", "Upload the facility template as an .xlsx file"),
          )
        }
        uploading={uploadFacilityData.isPending}
        file={file}
        onRemove={() => setFile(null)}
        required={!hasSavedFacilities}
        fileTypes={ASSESSMENT_FILE_TYPES}
        text={{
          title: translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_FACILITY_DATA", "Facility Data"),
          description: translateOr(
            t,
            "PM_CREATE_ASSESSMENT_HEAD_DOWNLOAD_FACILITY_TEMPLATE_DESC",
            "Download the facility template, mark the facilities this plan assesses, and upload it back",
          ),
          uploadTitle: translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_UPLOAD_FACILITY_DATA", "Upload Facility Data"),
          uploadDescription: translateOr(
            t,
            "PM_CREATE_ASSESSMENT_HEAD_UPLOAD_FACILITY_DATA_DESC",
            "Upload the filled-in template. Every row is checked before any facility is added to the plan.",
          ),
        }}
      />
    );
  } else {
    body = (
      <ActivityDetailsStep
        rows={rows}
        errors={rowErrors}
        activityCodes={ASSESSMENT_ACTIVITY_CODES}
        activities={activityMasters.data ?? []}
        organisations={assignableUsers.data?.organisations ?? []}
        users={users}
        loading={!rowsReady}
        planStartDate={toDateInput(plan?.startDate)}
        planEndDate={toDateInput(plan?.endDate)}
        onChange={changeRow}
        onAdd={(activityCode) => setRows((current) => [...current, emptyAssignmentRow(activityCode)])}
        onRemove={(row) => setRows((current) => removeAssignmentRow(current, row.key))}
        disabled={busy}
        fields={ASSESSOR_FIELDS}
        text={{
          title: translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_ACTIVITY_DETAILS", "Activity Details"),
          description: translateOr(
            t,
            "ES_PM_ASSESSMENT_ACTIVITY_DETAILS_DESC",
            "Choose who carries out the assessment. Give each role the assessment needs to one person.",
          ),
        }}
      />
    );
  }

  const canContinue =
    step === 1
      ? isAssessmentDetailsComplete(details)
      : step === 2
        ? file
          ? file.errorCount === 0
          : hasSavedFacilities
        : rowsReady;
  const ready = !loading && !failed && Boolean(project) && projectReady && (!assessmentId || Boolean(plan));

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar title={pageTitle} breadcrumbs={breadcrumbs} />

      <WizardProgress step={step} total={ASSESSMENT_PLAN_WIZARD_STEPS} title={stepTitles[step - 1]} />

      {body}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" size="sm" onClick={back} disabled={busy}>
          {translateOr(t, "CORE_COMMON_BACK", "Back")}
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={next}
          disabled={!ready || !canContinue || busy}
          loading={savePlan.isPending && (step === 1 || (step === 3 && !confirmOpen))}
        >
          {step === ASSESSMENT_PLAN_WIZARD_STEPS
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
      <ConfirmSubmitAssessmentPlanDialog
        open={confirmOpen}
        isSubmitting={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void submit()}
      />
      <AssessmentPlanSubmittedDialog
        planName={submitted?.name ?? null}
        updated={submitted?.updated ?? false}
        actions={
          submitted ? (
            <>
              <Button variant="outline" size="sm" onClick={() => void navigate({ to: employeeHomePath() })}>
                {translateOr(t, "ES_PM_GO_TO_HOME", "Go to home")}
              </Button>
              <Button size="sm" onClick={() => void navigate({ to: pmProjectFieldPlansPath(projectId) })}>
                {translateOr(t, "PM_LABEL_GO_TO_PROJECT", "Go to Project")}
              </Button>
            </>
          ) : null
        }
      />
    </div>
  );
}
