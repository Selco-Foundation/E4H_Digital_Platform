import {
  employeeHomePath,
  extractApiErrorMessage,
  saveFile,
  tenantId,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, Skeleton, toast, TopBar, WizardProgress } from "@/ui";
import { useNavigate, useParams, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityDetailsStep } from "../../components/create-field-plan/ActivityDetailsStep";
import {
  ConfirmRemoveAssignmentDialog,
  ConfirmSubmitFieldPlanDialog,
  FieldPlanSubmittedDialog,
} from "../../components/create-field-plan/FieldPlanDialogs";
import { FieldPlanDetailsStep } from "../../components/create-field-plan/FieldPlanDetailsStep";
import { IccTemplatesStep } from "../../components/create-field-plan/IccTemplatesStep";
import { FacilityDataStep } from "../../components/create-project/FacilityDataStep";
import { UnsavedChangesDialog } from "../../components/create-project/WizardDialogs";
import {
  MissingIccTemplateError,
  useActivityAssignments,
  useActivityMasters,
  useAssignableUsers,
  useDownloadFieldPlanTemplate,
  useDownloadIccTemplate,
  useFieldPlanRecord,
  useFieldPlanTemplates,
  useSaveActivityAssignments,
  useSaveFieldPlan,
  useSystemTypeCapacities,
  useSystemTypes,
  useUploadFieldPlanFacilityData,
  useUploadIccTemplate,
} from "../../hooks/use-field-plan-wizard";
import { FacilityTemplateError, usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import type { CreateFieldPlanRouteSearch } from "../../routes";
import type {
  AssignmentErrors,
  AssignmentField,
  AssignmentRow,
  FieldPlanDetailsForm,
  IccRow,
  IccRowUpload,
} from "../../types/field-plan";
import type { IngestedFile } from "../../types/project";
import { hasPmAccess } from "../../utils/access";
import {
  assignmentSignature,
  buildAssignmentChanges,
  buildCreateFieldPlanRequest,
  buildIccRows,
  buildScheduleFieldPlanRequest,
  buildUpdateFieldPlanRequest,
  EMPTY_FIELD_PLAN_DETAILS,
  emptyAssignmentRow,
  FIELD_PLAN_FILE_TYPES,
  FIELD_PLAN_WIZARD_STEPS,
  hasEveryRole,
  hasFieldPlanDetailsChanges,
  iccTemplateFileName,
  isDraftFieldPlan,
  isFieldPlanDetailsComplete,
  isIccRowComplete,
  isScheduledFieldPlan,
  lockedFieldPlanCodes,
  OFFERED_ACTIVITY_CODES,
  removeAssignmentRow,
  toAssignmentRows,
  toFieldPlanDetailsForm,
  updateAssignmentRow,
  validateAssignments,
} from "../../utils/field-plan-wizard";
import { pmCreateFieldPlanPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";
import { isScheduledProject, toDateInput } from "../../utils/project-wizard";

const isBlankDetails = (details: FieldPlanDetailsForm) =>
  !details.districtCodes.length &&
  !details.blockCodes.length &&
  !details.activityCodes.length &&
  !details.startDate &&
  !details.endDate;

/**
 * The field plan wizard: details, facility data, ICC templates, then who does the work. The plan
 * is saved as a draft on leaving the first step, so `?fieldPlanId=` appears from step 2 on and a
 * reload picks up from the stored plan. Submitting a draft schedules it; a scheduled plan is
 * reopened here from its project to change its dates, add places or reassign its work.
 */
export function CreateFieldPlanPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false }) as { projectId: string };
  const search = useSearch({ strict: false }) as CreateFieldPlanRouteSearch;
  const fieldPlanId = search.fieldPlanId;
  const step = search.step;

  const projectQuery = useProjectRecord(projectId);
  const jurisdiction = usePmJurisdictionScope();
  const project = projectQuery.data?.project;
  const projectGeography = project?.additionalDetails?.geographyDetails;
  const planQuery = useFieldPlanRecord(fieldPlanId);
  const plan = planQuery.data ?? null;
  const draft = isDraftFieldPlan(plan);
  const activityMasters = useActivityMasters();
  const systemTypes = useSystemTypes();
  const capacities = useSystemTypeCapacities(fieldPlanId);
  const templates = useFieldPlanTemplates(fieldPlanId);
  const assignableUsers = useAssignableUsers();
  const assignments = useActivityAssignments(fieldPlanId);

  const saveFieldPlan = useSaveFieldPlan();
  const downloadTemplate = useDownloadFieldPlanTemplate();
  const uploadFacilityData = useUploadFieldPlanFacilityData();
  const downloadIccTemplate = useDownloadIccTemplate();
  const uploadIccTemplate = useUploadIccTemplate();
  const saveAssignments = useSaveActivityAssignments();

  const [details, setDetails] = useState<FieldPlanDetailsForm>(EMPTY_FIELD_PLAN_DETAILS);
  const [file, setFile] = useState<IngestedFile | null>(null);
  const [iccUploads, setIccUploads] = useState<Record<string, IccRowUpload>>({});
  const [iccAttempted, setIccAttempted] = useState(false);
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [savedSignature, setSavedSignature] = useState("");
  const [rowErrors, setRowErrors] = useState<AssignmentErrors>({});
  const [rowsReady, setRowsReady] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [pendingRemove, setPendingRemove] = useState<AssignmentRow | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{ name: string; updated: boolean } | null>(null);

  // The form starts from the stored plan once per plan; later refetches don't overwrite edits.
  const loadedPlanId = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (plan && loadedPlanId.current !== plan.id) {
      loadedPlanId.current = plan.id;
      setDetails(toFieldPlanDetailsForm(plan));
    }
  }, [plan]);

  const planActivityCodes = useMemo(() => (plan?.activities ?? []).map((activity) => activity.code), [plan]);
  const users = assignableUsers.data?.users ?? [];

  // The assignment table starts from what is stored, once the users it names are known too.
  useEffect(() => {
    if (step !== 4 || rowsReady || !plan) return;
    if (!assignments.isSuccess || assignments.isFetching || !assignableUsers.isSuccess) return;
    const initial = toAssignmentRows(planActivityCodes, assignments.data, assignableUsers.data.users);
    setRows(initial);
    setSavedSignature(assignmentSignature(initial));
    setRowErrors({});
    setRowsReady(true);
  }, [step, rowsReady, plan, planActivityCodes, assignments.isSuccess, assignments.isFetching, assignments.data, assignableUsers.isSuccess, assignableUsers.data]);

  function goTo(nextStep: number, nextFieldPlanId = fieldPlanId) {
    // Files picked in a step belong to that visit, as in installation-ui.
    if (nextStep !== 2) setFile(null);
    if (nextStep !== 3) {
      setIccUploads({});
      setIccAttempted(false);
    }
    if (nextStep !== 4) setRowsReady(false);
    void navigate({
      to: pmCreateFieldPlanPath(projectId),
      search: { fieldPlanId: nextFieldPlanId, step: nextStep },
      replace: true,
    });
  }

  // Every step after the first needs the saved plan.
  const furthestStep = fieldPlanId ? FIELD_PLAN_WIZARD_STEPS : 1;
  useEffect(() => {
    if (step > furthestStep) goTo(furthestStep);
  }, [step, furthestStep]);

  const iccRows = useMemo(
    () => buildIccRows(capacities.data ?? [], templates.data ?? [], systemTypes.data ?? []),
    [capacities.data, templates.data, systemTypes.data],
  );

  if (!hasPmAccess(user?.roles)) return null;

  const offeredActivities = (activityMasters.data ?? []).filter((activity) =>
    OFFERED_ACTIVITY_CODES.includes(activity.code),
  );
  const stepTitles = [
    translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_FIELD_PLAN_DETAILS", "Field Plan Details"),
    translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_FACILITY_DATA", "Facility Data"),
    translateOr(t, "ICC_PRE_POPULATION", "ICC Pre-population"),
    translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_ACTIVITY_DETAILS", "Activity Details"),
  ];
  const pageTitle =
    plan && !draft
      ? translateOr(t, "ES_PM_EDIT_FIELD_PLAN", "Edit Field Plan")
      : translateOr(t, "ES_PM_CREATE_FIELD_PLAN", "Create Field Plan");
  const somethingWrong = (error: unknown) =>
    extractApiErrorMessage(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
  const nameOf = (code: string) => boundaryLabel(t, code);
  const hasSavedFacilities = (capacities.data?.length ?? 0) > 0;
  const busy =
    saveFieldPlan.isPending ||
    downloadTemplate.isPending ||
    uploadFacilityData.isPending ||
    uploadIccTemplate.isPending ||
    saveAssignments.isPending ||
    submitting;

  async function saveDetailsAndContinue() {
    if (!hasFieldPlanDetailsChanges(plan, details)) {
      goTo(2);
      return;
    }
    const stateCode = projectGeography?.state?.code ?? "";
    const activities = activityMasters.data ?? [];
    try {
      const saved = await saveFieldPlan.mutateAsync(
        plan
          ? buildUpdateFieldPlanRequest(plan, details, stateCode, activities)
          : buildCreateFieldPlanRequest(details, projectId, stateCode, activities, tenantId()),
      );
      toast.success(
        plan
          ? translateOr(t, "PM_TOAST_DRAFT_FIELD_PLAN_UPDATION_SUCCESS", "Field plan updated")
          : translateOr(t, "PM_TOAST_DRAFT_FIELD_PLAN_CREATION_SUCCESS", "Draft field plan created"),
      );
      goTo(2, saved.id);
    } catch (error) {
      toast.error(
        plan
          ? translateOr(t, "PM_TOAST_DRAFT_FIELD_PLAN_UPDATION_ERROR", "Couldn't update the field plan")
          : translateOr(t, "PM_TOAST_DRAFT_FIELD_PLAN_CREATION_ERROR", "Couldn't create the field plan"),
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
    if (!fieldPlanId) return;
    try {
      const result = await uploadFacilityData.mutateAsync({ file: picked, fieldPlanId });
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

  async function uploadIcc(row: IccRow, picked: File) {
    if (!fieldPlanId) return;
    if (!picked.name.toLowerCase().endsWith(".xlsx")) {
      toast.error(translateOr(t, "ES_PM_INVALID_ICC_FILE", "Upload the ICC template as an .xlsx file"));
      return;
    }
    try {
      const result = await uploadIccTemplate.mutateAsync({ row, file: picked, fieldPlanId });
      setIccUploads((current) => ({
        ...current,
        [row.key]: result.errorFile ? { fileName: null, errorFile: result.errorFile } : { fileName: picked.name },
      }));
      if (!result.errorFile) {
        toast.success(translateOr(t, "ES_PM_ICC_TEMPLATE_UPLOADED", "ICC template uploaded"));
      }
    } catch (error) {
      toast.error(translateOr(t, "ES_PM_ICC_UPLOAD_ERROR", "Couldn't upload the ICC template"), {
        description: somethingWrong(error),
      });
    }
  }

  async function downloadIcc(row: IccRow) {
    try {
      await downloadIccTemplate.mutateAsync({ row, fileName: iccTemplateFileName(row) });
      toast.success(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_SUCCESS", "Template downloaded"));
    } catch (error) {
      if (error instanceof MissingIccTemplateError) {
        toast.error(translateOr(t, "ES_PM_NO_ICC_TEMPLATE", "No ICC template is set up for this system type"));
      } else {
        toast.error(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_ERROR", "Couldn't download the template"), {
          description: somethingWrong(error),
        });
      }
    }
  }

  function continueFromIcc() {
    if (iccRows.every((row) => isIccRowComplete(row, iccUploads[row.key]))) {
      goTo(4);
      return;
    }
    setIccAttempted(true);
    toast.error(
      translateOr(t, "ES_PM_ICC_TEMPLATES_REQUIRED", "Upload the ICC template of every system before continuing"),
    );
  }

  /** Checks the table; false, with the problem shown, when it can't be sent. */
  function checkAssignments(forSubmit: boolean): boolean {
    const { errors, hasErrors, allBlank } = validateAssignments(rows);
    setRowErrors(errors);
    if (hasErrors) {
      toast.error(translateOr(t, "ES_PM_FILL_HIGHLIGHTED_FIELDS", "Fill in the highlighted fields"));
      return false;
    }
    if (!forSubmit && allBlank) {
      toast.error(
        translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_EMPTY_SAVE_WARNING", "Fill in at least one assignment to save"),
      );
      return false;
    }
    if (forSubmit && !hasEveryRole(rows, planActivityCodes, activityMasters.data ?? [])) {
      toast.error(
        translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_ROLES_PRESENCE_ERROR", "Assign every role the activity needs"),
      );
      return false;
    }
    return true;
  }

  const assignmentChanges = () =>
    buildAssignmentChanges(rows, {
      fieldPlanId: fieldPlanId ?? "",
      assignedBy: user?.uuid ?? "",
      tenantId: tenantId(),
      activities: activityMasters.data ?? [],
    });

  async function saveAssignmentRows() {
    if (!checkAssignments(false)) return;
    try {
      await saveAssignments.mutateAsync(assignmentChanges());
      toast.success(translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_SAVE_SUCCESS", "Activity details saved"));
      // Reload the table from the refreshed assignments, so new rows carry their ids.
      setRowsReady(false);
    } catch (error) {
      toast.error(translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_SAVE_ERROR", "Couldn't save the activity details"), {
        description: somethingWrong(error),
      });
    }
  }

  async function submit() {
    if (!plan) return;
    setSubmitting(true);
    try {
      await saveAssignments.mutateAsync(assignmentChanges());
      if (draft) await saveFieldPlan.mutateAsync(buildScheduleFieldPlanRequest(plan));
      setConfirmOpen(false);
      setSubmitted({ name: plan.name ?? plan.id, updated: !draft });
    } catch (error) {
      setRowsReady(false);
      toast.error(
        draft
          ? translateOr(t, "PM_TOAST_FIELD_PLAN_SUBMIT_CREATE_ERROR", "Couldn't submit the field plan")
          : translateOr(t, "PM_TOAST_FIELD_PLAN_SUBMIT_UPDATE_ERROR", "Couldn't update the field plan"),
        { description: somethingWrong(error) },
      );
    } finally {
      setSubmitting(false);
    }
  }

  function next() {
    if (step === 1) void saveDetailsAndContinue();
    else if (step === 2) goTo(3);
    else if (step === 3) continueFromIcc();
    else if (!checkAssignments(true)) return;
    else if (draft) setConfirmOpen(true);
    else void submit();
  }

  function leaveWizard() {
    if (window.history.length > 1) router.history.back();
    else void navigate({ to: pmProjectFieldPlansPath(projectId) });
  }

  function back() {
    if (step === 1) {
      const unsaved = plan ? hasFieldPlanDetailsChanges(plan, details) : !isBlankDetails(details);
      if (unsaved) setPendingLeave(() => leaveWizard);
      else leaveWizard();
    } else if (step === 4 && assignmentSignature(rows) !== savedSignature) {
      setPendingLeave(() => () => goTo(3));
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

  function removeRow(row: AssignmentRow) {
    if (row.saved) setPendingRemove(row);
    else setRows((current) => removeAssignmentRow(current, row.key));
  }

  const breadcrumbs = [
    { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
    { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
    ...(project?.name ? [{ label: project.name, to: pmProjectFieldPlansPath(projectId) }] : []),
    { label: plan?.name ?? pageTitle },
  ];

  const loading = projectQuery.isLoading || (Boolean(fieldPlanId) && planQuery.isLoading);
  const failed = projectQuery.isError || (Boolean(fieldPlanId) && planQuery.isError);
  const projectReady = isScheduledProject(projectQuery.data);

  let body;
  if (loading) {
    body = <Skeleton className="h-64 w-full" />;
  } else if (failed || !project || (fieldPlanId && !plan)) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {failed
          ? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.")
          : !project
            ? translateOr(t, "ES_PM_PROJECT_NOT_FOUND", "Project not found")
            : translateOr(t, "ES_PM_FIELD_PLAN_NOT_FOUND", "Field plan not found")}
      </p>
    );
  } else if (!projectReady) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {translateOr(t, "ES_PM_PROJECT_NOT_SCHEDULED", "Submit the project before adding field plans to it.")}
      </p>
    );
  } else if (step === 1) {
    body = (
      <FieldPlanDetailsStep
        value={details}
        onChange={setDetails}
        projectGeography={projectGeography}
        jurisdiction={jurisdiction}
        projectStartDate={toDateInput(project.startDate)}
        projectEndDate={toDateInput(project.endDate)}
        activities={offeredActivities}
        activitiesLoading={activityMasters.isLoading}
        locked={lockedFieldPlanCodes(plan)}
      />
    );
  } else if (step === 2) {
    body = (
      <FacilityDataStep
        onDownloadTemplate={() => void downloadFacilityTemplate()}
        downloading={downloadTemplate.isPending}
        onUpload={(picked) => void uploadFacilities(picked)}
        onInvalidFile={() =>
          toast.error(translateOr(t, "ES_PM_INVALID_FIELD_PLAN_FACILITY_FILE", "Upload the facility template as an .xlsx file"))
        }
        uploading={uploadFacilityData.isPending}
        file={file}
        onRemove={() => setFile(null)}
        required={!hasSavedFacilities}
        fileTypes={FIELD_PLAN_FILE_TYPES}
        text={{
          title: translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_FACILITY_DATA", "Facility Data"),
          description: translateOr(
            t,
            "ES_PM_FIELD_PLAN_FACILITY_DATA_DESC",
            "Download the facility template, mark the facilities this plan covers, and upload it back",
          ),
          uploadTitle: translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_UPLOAD_FACILITY_DATA", "Upload Facility Data"),
          uploadDescription: translateOr(
            t,
            "PM_CREATE_FIELD_PLAN_HEAD_UPLOAD_FACILITY_DATA_DESC",
            "Upload the filled-in template. Every row is checked before any facility is added to the plan.",
          ),
        }}
      />
    );
  } else if (step === 3) {
    body = (
      <IccTemplatesStep
        rows={iccRows}
        uploads={iccUploads}
        loading={capacities.isLoading || templates.isLoading || systemTypes.isLoading}
        locked={isScheduledFieldPlan(plan)}
        showMissing={iccAttempted}
        uploadingKey={uploadIccTemplate.isPending ? uploadIccTemplate.variables?.row.key : undefined}
        downloadingKey={downloadIccTemplate.isPending ? downloadIccTemplate.variables?.row.key : undefined}
        onUpload={(row, picked) => void uploadIcc(row, picked)}
        onDownloadTemplate={(row) => void downloadIcc(row)}
        onRemove={(row) => setIccUploads((current) => ({ ...current, [row.key]: { fileName: null } }))}
        onDownloadErrors={(row) => {
          const errorFile = iccUploads[row.key]?.errorFile;
          if (errorFile) saveFile(errorFile.data, errorFile.name);
        }}
      />
    );
  } else {
    body = (
      <ActivityDetailsStep
        rows={rows}
        errors={rowErrors}
        activityCodes={planActivityCodes}
        activities={activityMasters.data ?? []}
        organisations={assignableUsers.data?.organisations ?? []}
        users={users}
        loading={!rowsReady}
        planStartDate={toDateInput(plan?.startDate)}
        planEndDate={toDateInput(plan?.endDate)}
        onChange={changeRow}
        onAdd={(activityCode) => setRows((current) => [...current, emptyAssignmentRow(activityCode)])}
        onRemove={removeRow}
        onSave={() => void saveAssignmentRows()}
        saving={saveAssignments.isPending && !submitting}
        disabled={busy}
      />
    );
  }

  const canContinue =
    step === 1
      ? isFieldPlanDetailsComplete(details)
      : step === 2
        ? file
          ? file.errorCount === 0
          : hasSavedFacilities
        : step === 3
          ? iccRows.length > 0
          : rowsReady;
  const ready = !loading && !failed && Boolean(project) && projectReady && (!fieldPlanId || Boolean(plan));

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar title={pageTitle} breadcrumbs={breadcrumbs} />

      <WizardProgress step={step} total={FIELD_PLAN_WIZARD_STEPS} title={stepTitles[step - 1]} />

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
          loading={saveFieldPlan.isPending && step === 1}
        >
          {step === FIELD_PLAN_WIZARD_STEPS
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
      <ConfirmRemoveAssignmentDialog
        open={pendingRemove !== null}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (pendingRemove) setRows((current) => removeAssignmentRow(current, pendingRemove.key));
          setPendingRemove(null);
        }}
      />
      <ConfirmSubmitFieldPlanDialog
        open={confirmOpen}
        isSubmitting={submitting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void submit()}
      />
      <FieldPlanSubmittedDialog
        fieldPlanName={submitted?.name ?? null}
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
