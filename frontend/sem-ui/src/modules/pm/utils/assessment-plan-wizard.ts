import type {
  AssessmentDetailsForm,
  AssessmentPlan,
  AssessmentPlanUpsertRequest,
  AssessorAssignment,
} from "../types/assessment-plan";
import type { AssignableUser, AssignmentErrors, AssignmentField, AssignmentRow } from "../types/field-plan";
import type { ProjectGeographyDetails } from "../types/project";
import { emptyAssignmentRow } from "./field-plan-wizard";
import { buildFacilityTemplateRequest, toDateInput, toEpoch } from "./project-wizard";

export const ASSESSMENT_PLAN_WIZARD_STEPS = 3;

/** The facility template comes back as an .xlsx, and only that is taken back. */
export const ASSESSMENT_FILE_TYPES = [".xlsx"];

/** The MDMS `common-masters.Activities` code of an assessment: its roles are who assesses. */
export const ASSESSMENT_ACTIVITY_CODE = "ASSESSMENT";

/** An assessor is an organisation, a role and that organisation's user: no dates or PO number. */
export const ASSESSOR_FIELDS: AssignmentField[] = ["organizationId", "roleCode", "userUuid"];

export const EMPTY_ASSESSMENT_DETAILS: AssessmentDetailsForm = {
  name: "",
  districtCodes: [],
  blockCodes: [],
  startDate: "",
  endDate: "",
};

const upper = (value: unknown) => String(value ?? "").trim().toUpperCase();

/** A plan not yet submitted; a plan with no status is one too. */
export function isDraftAssessmentPlan(plan: AssessmentPlan | null | undefined): boolean {
  const status = upper(plan?.status);
  return !status || status === "DRAFT";
}

export function toAssessmentDetailsForm(plan: AssessmentPlan): AssessmentDetailsForm {
  return {
    name: plan.name ?? "",
    districtCodes: plan.geographyDetails?.districts ?? [],
    blockCodes: plan.geographyDetails?.blocks ?? [],
    startDate: toDateInput(plan.startDate),
    endDate: toDateInput(plan.endDate),
  };
}

/** A name, at least one district and block, and a start no later than the end. */
export function isAssessmentDetailsComplete(form: AssessmentDetailsForm): boolean {
  return (
    form.name.trim().length > 0 &&
    form.districtCodes.length > 0 &&
    form.blockCodes.length > 0 &&
    Boolean(form.startDate) &&
    Boolean(form.endDate) &&
    form.startDate <= form.endDate
  );
}

const sameCodes = (a: string[], b: string[]) => a.length === b.length && a.every((code) => b.includes(code));

/** Whether the form holds anything the stored plan doesn't: a new plan always has. */
export function hasAssessmentDetailsChanges(plan: AssessmentPlan | null | undefined, form: AssessmentDetailsForm): boolean {
  if (!plan) return true;
  const stored = toAssessmentDetailsForm(plan);
  return (
    stored.name !== form.name.trim() ||
    stored.startDate !== form.startDate ||
    stored.endDate !== form.endDate ||
    !sameCodes(stored.districtCodes, form.districtCodes) ||
    !sameCodes(stored.blockCodes, form.blockCodes)
  );
}

/** The districts and blocks a submitted plan already holds: they can't be removed. */
export function lockedAssessmentCodes(plan: AssessmentPlan | null | undefined): Set<string> {
  if (!plan || isDraftAssessmentPlan(plan)) return new Set();
  const { districtCodes, blockCodes } = toAssessmentDetailsForm(plan);
  return new Set([...districtCodes, ...blockCodes]);
}

function planFields(form: AssessmentDetailsForm, stateCode: string) {
  return {
    name: form.name.trim(),
    startDate: toEpoch(form.startDate),
    endDate: toEpoch(form.endDate),
    geographyDetails: { state: stateCode, districts: form.districtCodes, blocks: form.blockCodes },
  };
}

/** A new draft plan in the project's state. */
export function buildCreateAssessmentPlanRequest(
  form: AssessmentDetailsForm,
  projectId: string,
  stateCode: string,
  tenantId: string,
): AssessmentPlanUpsertRequest {
  return { plan: { tenantId, projectId, ...planFields(form, stateCode) } };
}

/** The stored plan with the form's details; everything else is sent back as it was. */
export function buildUpdateAssessmentPlanRequest(
  plan: AssessmentPlan,
  form: AssessmentDetailsForm,
  stateCode: string,
): AssessmentPlanUpsertRequest {
  return { plan: { ...plan, ...planFields(form, stateCode) } };
}

/** Gives the plan its assessors; a draft is also activated, as submitting it does. */
export function buildSubmitAssessmentPlanRequest(
  plan: AssessmentPlan,
  assessors: AssessorAssignment[],
): AssessmentPlanUpsertRequest {
  return {
    plan: isDraftAssessmentPlan(plan) ? { ...plan, status: "ACTIVE" } : plan,
    assessors,
  };
}

/** The body of the plan's facility template download: the project's places the plan covers. */
export function buildAssessmentTemplateRequest(
  projectId: string,
  plan: AssessmentPlan,
  projectGeography: ProjectGeographyDetails | undefined,
  nameOf: (code: string) => string,
) {
  const districts = new Map((projectGeography?.districts ?? []).map((district) => [district.code, district]));
  const blocks = new Map((projectGeography?.blocks ?? []).map((block) => [block.code, block]));
  const geography: ProjectGeographyDetails = {
    state: { code: plan.geographyDetails?.state || projectGeography?.state?.code || "" },
    districts: (plan.geographyDetails?.districts ?? []).map((code) => districts.get(code) ?? { code }),
    blocks: (plan.geographyDetails?.blocks ?? []).map((code) => blocks.get(code) ?? { code }),
  };
  return {
    boundary_data: buildFacilityTemplateRequest(projectId, geography, nameOf).boundary_data,
    projectId,
    planId: plan.id,
    tenantId: "in",
  };
}

/**
 * The plan's assessors as table rows, one empty row when it has none. The organisation is found
 * from the user, as the plan stores only the role and the user.
 */
export function toAssessorRows(assessors: AssessorAssignment[], users: AssignableUser[]): AssignmentRow[] {
  const rows = assessors.map((assessor, index) => ({
    ...emptyAssignmentRow(ASSESSMENT_ACTIVITY_CODE),
    key: `assessor-${index}`,
    organizationId: users.find((user) => user.uuid === assessor.userId)?.organizationId ?? "",
    roleCode: assessor.role,
    userUuid: assessor.userId,
  }));
  return rows.length ? rows : [emptyAssignmentRow(ASSESSMENT_ACTIVITY_CODE)];
}

const isBlankAssessorRow = (row: AssignmentRow) => ASSESSOR_FIELDS.every((field) => !row[field]);

/**
 * Missing fields of every started row, and roles given twice: the backend takes each role once.
 * Empty rows are left out of the submit, not flagged.
 */
export function validateAssessors(rows: AssignmentRow[]): {
  errors: AssignmentErrors;
  hasMissing: boolean;
  hasDuplicateRole: boolean;
} {
  const errors: AssignmentErrors = {};
  const started = rows.filter((row) => !row.removed && !isBlankAssessorRow(row));
  let hasMissing = false;
  for (const row of started) {
    const missing = ASSESSOR_FIELDS.filter((field) => !row[field]);
    if (missing.length) {
      hasMissing = true;
      errors[row.key] = Object.fromEntries(missing.map((field) => [field, true]));
    }
  }

  const byRole = new Map<string, AssignmentRow[]>();
  for (const row of started) {
    if (row.roleCode) byRole.set(row.roleCode, [...(byRole.get(row.roleCode) ?? []), row]);
  }
  let hasDuplicateRole = false;
  for (const sameRole of byRole.values()) {
    if (sameRole.length < 2) continue;
    hasDuplicateRole = true;
    for (const row of sameRole) errors[row.key] = { ...errors[row.key], roleCode: true };
  }

  return { errors, hasMissing, hasDuplicateRole };
}

/** The filled-in rows as the plan update takes them. */
export function buildAssessors(rows: AssignmentRow[]): AssessorAssignment[] {
  return rows
    .filter((row) => !row.removed && !isBlankAssessorRow(row))
    .map((row) => ({ role: row.roleCode, userId: row.userUuid }));
}

/** What the table holds, to tell whether leaving it would drop changes. */
export function assessorSignature(rows: AssignmentRow[]): string {
  return JSON.stringify(
    rows.filter((row) => !row.removed && !isBlankAssessorRow(row)).map((row) => ASSESSOR_FIELDS.map((field) => row[field])),
  );
}
