import { employeeHomePath, extractApiErrorMessage, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Button, Skeleton, toast, TopBar, WizardProgress } from "@/ui";
import { useNavigate, useParams, useRouter, useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AmcGeographyStep } from "../../components/create-amc/AmcGeographyStep";
import { AmcSubmittedDialog } from "../../components/create-amc/AmcSubmittedDialog";
import { ActivityDetailsStep } from "../../components/create-field-plan/ActivityDetailsStep";
import { FacilityDataStep } from "../../components/create-project/FacilityDataStep";
import { UnsavedChangesDialog } from "../../components/create-project/WizardDialogs";
import {
  useAmcConfiguration,
  useAmcPlanRecord,
  useDownloadAmcTemplate,
  useUploadAmcFacilityData,
} from "../../hooks/use-amc-wizard";
import { useActivityMasters, useAssignableUsers } from "../../hooks/use-field-plan-wizard";
import { FacilityTemplateError, usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import type { CreateAmcRouteSearch } from "../../routes";
import type { AmcGeographyForm } from "../../types/amc-plan";
import type { AssignmentErrors, AssignmentField, AssignmentRow } from "../../types/field-plan";
import type { IngestedFile } from "../../types/project";
import { hasPmAccess } from "../../utils/access";
import {
  AMC_ACTIVITY_CODE,
  AMC_FILE_TYPES,
  AMC_USER_FIELDS,
  AMC_WIZARD_STEPS,
  buildAmcTemplateRequest,
  buildAmcUserInfoList,
  EMPTY_AMC_GEOGRAPHY,
  filledAmcRows,
  isAmcGeographyComplete,
  toAmcGeographyDetails,
  toAmcGeographyForm,
  toAmcUserRows,
  validateAmcUsers,
} from "../../utils/amc-wizard";
import { emptyAssignmentRow, hasEveryRole, removeAssignmentRow, updateAssignmentRow } from "../../utils/field-plan-wizard";
import { pmCreateAmcPlanPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";
import { isScheduledProject } from "../../utils/project-wizard";

/**
 * The AMC wizard, as installation-ui's: where the AMC applies, who does its work, then its
 * facilities. Nothing is saved until the facility upload, which creates the AMC, or adds the
 * facilities to the AMC plan opened from its project (`?amcPlanId=`). Until then the choices live
 * on this page only, so a reload starts again from the first step.
 */
export function CreateAmcPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const router = useRouter();
  const navigate = useNavigate();
  const { projectId } = useParams({ strict: false }) as { projectId: string };
  const search = useSearch({ strict: false }) as CreateAmcRouteSearch;
  const amcPlanId = search.amcPlanId;
  const step = search.step;

  const projectQuery = useProjectRecord(projectId);
  const jurisdiction = usePmJurisdictionScope();
  const project = projectQuery.data?.project;
  const projectGeography = project?.additionalDetails?.geographyDetails;
  const planQuery = useAmcPlanRecord(amcPlanId);
  const configurationQuery = useAmcConfiguration(amcPlanId);
  const activityMasters = useActivityMasters();
  const assignableUsers = useAssignableUsers();
  const downloadTemplate = useDownloadAmcTemplate();
  const uploadFacilityData = useUploadAmcFacilityData();

  const [geography, setGeography] = useState<AmcGeographyForm>(EMPTY_AMC_GEOGRAPHY);
  const [rows, setRows] = useState<AssignmentRow[]>([]);
  const [rowErrors, setRowErrors] = useState<AssignmentErrors>({});
  // The users passed the checks since they last changed: the facility step needs them.
  const [usersChecked, setUsersChecked] = useState(false);
  const [file, setFile] = useState<IngestedFile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const users = assignableUsers.data?.users ?? [];

  // The form starts once, from the opened AMC plan if there is one, once the users it names are known.
  const initialised = useRef(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (initialised.current || !assignableUsers.isSuccess) return;
    if (amcPlanId && !configurationQuery.isSuccess) return;
    initialised.current = true;
    const configuration = configurationQuery.data ?? null;
    setGeography(toAmcGeographyForm(configuration));
    setRows(toAmcUserRows(configuration, assignableUsers.data.users));
    setReady(true);
  }, [amcPlanId, assignableUsers.isSuccess, assignableUsers.data, configurationQuery.isSuccess, configurationQuery.data]);

  function goTo(nextStep: number) {
    // A file picked in the facility step belongs to that visit, as in installation-ui.
    if (nextStep !== 3) setFile(null);
    void navigate({ to: pmCreateAmcPlanPath(projectId), search: { amcPlanId, step: nextStep }, replace: true });
  }

  // A step needs every step before it done on this page.
  const furthestStep = !isAmcGeographyComplete(geography) ? 1 : usersChecked ? 3 : 2;
  useEffect(() => {
    if (ready && step > furthestStep) goTo(furthestStep);
  }, [ready, step, furthestStep]);

  if (!hasPmAccess(user?.roles)) return null;

  const stepTitles = [
    translateOr(t, "PM_CREATE_AMC_HEAD_GEOGRAPHY_DETAILS", "Geography Details"),
    translateOr(t, "PM_CREATE_AMC_HEAD_USER_MANAGEMENT", "User Management"),
    translateOr(t, "PM_CREATE_AMC_HEAD_FACILITY_DATA", "Facility Data"),
  ];
  const pageTitle = amcPlanId
    ? translateOr(t, "ES_PM_EDIT_AMC", "Edit AMC")
    : translateOr(t, "ES_PM_CREATE_AMC", "Create AMC");
  const planName = planQuery.data?.name;
  const somethingWrong = (error: unknown) =>
    extractApiErrorMessage(error) ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
  const stateCode = projectGeography?.state?.code ?? "";
  const amcActivity = (activityMasters.data ?? []).find((activity) => activity.code === AMC_ACTIVITY_CODE);
  const busy = downloadTemplate.isPending || uploadFacilityData.isPending;

  const userInfoList = () =>
    buildAmcUserInfoList(rows, {
      users,
      organisations: assignableUsers.data?.organisations ?? [],
      activity: amcActivity,
      projectId,
      assignedBy: user?.uuid ?? "",
    });

  function changeGeography(next: AmcGeographyForm) {
    setGeography(next);
    setDirty(true);
  }

  function changeRow(key: string, field: AssignmentField, value: string) {
    setRows((current) => current.map((row) => (row.key === key ? updateAssignmentRow(row, field, value, users) : row)));
    setRowErrors((current) => {
      if (!current[key]?.[field]) return current;
      const { [field]: _cleared, ...rest } = current[key];
      return { ...current, [key]: rest };
    });
    setUsersChecked(false);
    setDirty(true);
  }

  function changeRows(next: (current: AssignmentRow[]) => AssignmentRow[]) {
    setRows(next);
    setUsersChecked(false);
    setDirty(true);
  }

  /** Checks the users; false, with the problem shown, when they can't be used. */
  function checkUsers(): boolean {
    const { errors, hasMissing, hasMixedPoNumbers } = validateAmcUsers(rows);
    setRowErrors(errors);
    if (hasMissing) {
      toast.error(translateOr(t, "ES_PM_FILL_HIGHLIGHTED_FIELDS", "Fill in the highlighted fields"));
      return false;
    }
    if (hasMixedPoNumbers) {
      toast.error(translateOr(t, "PM_ALL_PO_NUMBER_MUST_BE_SAME", "All PO numbers must be the same"));
      return false;
    }
    if (!hasEveryRole(filledAmcRows(rows), [AMC_ACTIVITY_CODE], activityMasters.data ?? [])) {
      toast.error(
        translateOr(t, "PM_TOAST_ACTIVITY_DETAILS_ROLES_PRESENCE_ERROR", "Assign every role the activity needs"),
      );
      return false;
    }
    return true;
  }

  async function downloadFacilityTemplate() {
    try {
      await downloadTemplate.mutateAsync(
        buildAmcTemplateRequest(projectId, geography, projectGeography, (code) => boundaryLabel(t, code), userInfoList()),
      );
      toast.success(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_SUCCESS", "Template downloaded"));
    } catch (error) {
      toast.error(translateOr(t, "PM_TOAST_FACILITY_TEMPLATE_DOWNLOAD_ERROR", "Couldn't download the template"), {
        description: somethingWrong(error),
      });
    }
  }

  async function uploadFacilities(picked: File) {
    try {
      const result = await uploadFacilityData.mutateAsync({
        file: picked,
        request: {
          projectId,
          amcPlanId,
          userInfoList: userInfoList(),
          geographyDetails: toAmcGeographyDetails(geography, stateCode),
        },
      });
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

  function next() {
    if (step === 1) goTo(2);
    else if (step === 2) {
      if (!checkUsers()) return;
      setUsersChecked(true);
      goTo(3);
    } else if (file?.errorCount === 0) setSubmitted(true);
    else toast.error(translateOr(t, "PM_TOAST_FACILITY_UPLOAD_MANDATORY", "Upload the facility data to continue"));
  }

  function leaveWizard() {
    if (window.history.length > 1) router.history.back();
    else void navigate({ to: pmProjectFieldPlansPath(projectId) });
  }

  function back() {
    if (step > 1) goTo(step - 1);
    else if (dirty) setPendingLeave(() => leaveWizard);
    else leaveWizard();
  }

  const breadcrumbs = [
    { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
    { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
    ...(project?.name ? [{ label: project.name, to: pmProjectFieldPlansPath(projectId) }] : []),
    { label: planName ?? pageTitle },
  ];

  const loading = projectQuery.isLoading || (Boolean(amcPlanId) && configurationQuery.isLoading);
  const failed =
    projectQuery.isError || assignableUsers.isError || (Boolean(amcPlanId) && configurationQuery.isError);
  const projectReady = isScheduledProject(projectQuery.data);

  let body;
  if (loading) {
    body = <Skeleton className="h-64 w-full" />;
  } else if (failed || !project) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {failed
          ? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.")
          : translateOr(t, "ES_PM_PROJECT_NOT_FOUND", "Project not found")}
      </p>
    );
  } else if (!projectReady) {
    body = (
      <p className="sem-card p-6 text-body-9 text-muted-foreground">
        {translateOr(t, "ES_PM_AMC_PROJECT_NOT_SCHEDULED", "Submit the project before adding an AMC to it.")}
      </p>
    );
  } else if (step === 1) {
    body = (
      <AmcGeographyStep
        value={geography}
        onChange={changeGeography}
        projectGeography={projectGeography}
        jurisdiction={jurisdiction}
      />
    );
  } else if (step === 2) {
    body = (
      <ActivityDetailsStep
        rows={rows}
        errors={rowErrors}
        activityCodes={[AMC_ACTIVITY_CODE]}
        activities={activityMasters.data ?? []}
        organisations={assignableUsers.data?.organisations ?? []}
        users={users}
        loading={!ready}
        planStartDate=""
        planEndDate=""
        onChange={changeRow}
        onAdd={(activityCode) => changeRows((current) => [...current, emptyAssignmentRow(activityCode)])}
        onRemove={(row) => changeRows((current) => removeAssignmentRow(current, row.key))}
        disabled={busy}
        fields={AMC_USER_FIELDS}
        text={{
          title: translateOr(t, "PM_CREATE_AMC_HEAD_USER_MANAGEMENT", "User Management"),
          description: translateOr(
            t,
            "ES_PM_AMC_USERS_DESC",
            "Choose who carries out the AMC. Every user must have the same PO number.",
          ),
        }}
      />
    );
  } else {
    body = (
      <FacilityDataStep
        onDownloadTemplate={() => void downloadFacilityTemplate()}
        downloading={downloadTemplate.isPending}
        onUpload={(picked) => void uploadFacilities(picked)}
        onInvalidFile={() =>
          toast.error(translateOr(t, "ES_PM_INVALID_AMC_FACILITY_FILE", "Upload the AMC template as an .xlsx file"))
        }
        uploading={uploadFacilityData.isPending}
        file={file}
        onRemove={() => setFile(null)}
        required
        fileTypes={AMC_FILE_TYPES}
        text={{
          title: translateOr(t, "PM_CREATE_AMC_HEAD_DOWNLOAD_FACILITY_TEMPLATE", "Download Facility Template"),
          description: translateOr(
            t,
            "PM_CREATE_AMC_HEAD_DOWNLOAD_FACILITY_TEMPLATE_DESC",
            "Download the template of the project's facilities in the chosen places, and fill in each one's AMC",
          ),
          uploadTitle: translateOr(t, "PM_CREATE_AMC_HEAD_UPLOAD_FACILITY_DATA", "Upload Facility Data"),
          uploadDescription: translateOr(
            t,
            "PM_CREATE_AMC_HEAD_UPLOAD_FACILITY_DATA_DESC",
            "Upload the filled-in template. Every row is checked before the AMC is created.",
          ),
        }}
      />
    );
  }

  const canContinue =
    step === 1 ? isAmcGeographyComplete(geography) : step === 2 ? ready : file?.errorCount === 0;
  const usable = !loading && !failed && Boolean(project) && projectReady;

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar title={pageTitle} breadcrumbs={breadcrumbs} />

      <WizardProgress step={step} total={AMC_WIZARD_STEPS} title={stepTitles[step - 1]} />

      {body}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" size="sm" onClick={back} disabled={busy}>
          {translateOr(t, "CORE_COMMON_BACK", "Back")}
        </Button>
        <Button type="button" size="sm" onClick={next} disabled={!usable || !canContinue || busy}>
          {step === AMC_WIZARD_STEPS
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
      <AmcSubmittedDialog
        open={submitted}
        updated={Boolean(amcPlanId)}
        planName={planName}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => void navigate({ to: employeeHomePath() })}>
              {translateOr(t, "ES_PM_GO_TO_HOME", "Go to home")}
            </Button>
            <Button size="sm" onClick={() => void navigate({ to: pmProjectFieldPlansPath(projectId) })}>
              {translateOr(t, "PM_LABEL_GO_TO_PROJECT", "Go to Project")}
            </Button>
          </>
        }
      />
    </div>
  );
}
