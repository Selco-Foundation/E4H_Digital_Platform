import type { BoundaryHierarchy } from "@/shared";
import type {
  ActivityAssignment,
  ActivityMaster,
  AssignableUser,
  AssignmentErrors,
  AssignmentField,
  AssignmentRow,
  FieldPlan,
  FieldPlanDetailsForm,
  FieldPlanTemplate,
  FieldPlanUpsertRequest,
  IccReportItem,
  IccRow,
  IccRowUpload,
  IccTemplate,
  OrgUser,
  SystemTypeCapacity,
} from "../types/field-plan";
import type { ProjectGeographyDetails } from "../types/project";
import { blobErrorMessage, buildFacilityTemplateRequest, toDateInput, toEpoch } from "./project-wizard";

/** The field plan wizard's steps, in order. */
export const FIELD_PLAN_WIZARD_STEPS = 4;

/** The facility data and ICC template file type the ingestion service reads for a field plan. */
export const FIELD_PLAN_FILE_TYPES = [".xlsx"];

/** The activities a field plan can hold for now: installation only, as in installation-ui. */
export const OFFERED_ACTIVITY_CODES = ["INS"];

export const EMPTY_FIELD_PLAN_DETAILS: FieldPlanDetailsForm = {
  districtCodes: [],
  blockCodes: [],
  startDate: "",
  endDate: "",
  activityCodes: [],
};

const upper = (value: string | null | undefined) => (value ?? "").toUpperCase();

/** A plan with no status yet counts as a draft too. */
export function isDraftFieldPlan(plan: FieldPlan | null | undefined): boolean {
  const status = upper(plan?.status);
  return !status || status === "DRAFT";
}

/** Scheduled plans keep their places and activities, and their ICC templates can't change. */
export function isScheduledFieldPlan(plan: FieldPlan | null | undefined): boolean {
  return upper(plan?.status) === "SCHEDULED";
}

export function toFieldPlanDetailsForm(plan: FieldPlan): FieldPlanDetailsForm {
  return {
    districtCodes: plan.geographyDetails?.districts ?? [],
    blockCodes: plan.geographyDetails?.blocks ?? [],
    startDate: toDateInput(plan.startDate),
    endDate: toDateInput(plan.endDate),
    activityCodes: (plan.activities ?? []).map((activity) => activity.code).filter(Boolean),
  };
}

/** At least one district, block and activity, and a start no later than the end. */
export function isFieldPlanDetailsComplete(form: FieldPlanDetailsForm): boolean {
  return (
    form.districtCodes.length > 0 &&
    form.blockCodes.length > 0 &&
    form.activityCodes.length > 0 &&
    Boolean(form.startDate) &&
    Boolean(form.endDate) &&
    form.startDate <= form.endDate
  );
}

const sameCodes = (a: string[], b: string[]) => a.length === b.length && a.every((code) => b.includes(code));

/** Whether the form holds anything the stored plan doesn't: a new plan always has. */
export function hasFieldPlanDetailsChanges(plan: FieldPlan | null | undefined, form: FieldPlanDetailsForm): boolean {
  if (!plan) return true;
  const stored = toFieldPlanDetailsForm(plan);
  return (
    stored.startDate !== form.startDate ||
    stored.endDate !== form.endDate ||
    !sameCodes(stored.districtCodes, form.districtCodes) ||
    !sameCodes(stored.blockCodes, form.blockCodes) ||
    !sameCodes(stored.activityCodes, form.activityCodes)
  );
}

/** The districts, blocks and activities a scheduled plan already holds: they can't be removed. */
export function lockedFieldPlanCodes(plan: FieldPlan | null | undefined): Set<string> {
  if (!plan || isDraftFieldPlan(plan)) return new Set();
  const { districtCodes, blockCodes, activityCodes } = toFieldPlanDetailsForm(plan);
  return new Set([...districtCodes, ...blockCodes, ...activityCodes]);
}

/**
 * The project's places as a boundary tree, so the plan's selects offer only those. A place whose
 * parent the project didn't store is put under the project's state, or left without a district.
 */
export function projectBoundaryHierarchy(geography: ProjectGeographyDetails | undefined): BoundaryHierarchy {
  const stateCode = geography?.state?.code ?? "";
  return {
    states: stateCode ? [{ code: stateCode, parentCode: "" }] : [],
    districts: (geography?.districts ?? []).map((district) => ({
      code: district.code,
      parentCode: district.stateCode || stateCode,
    })),
    blocks: (geography?.blocks ?? []).map((block) => ({ code: block.code, parentCode: block.districtCode ?? "" })),
  };
}

function planActivities(codes: string[], activities: ActivityMaster[]) {
  return codes.map((code) => ({ code, name: activities.find((activity) => activity.code === code)?.name ?? code }));
}

function planGeography(form: FieldPlanDetailsForm, stateCode: string) {
  return { state: stateCode, districts: form.districtCodes, blocks: form.blockCodes };
}

export function buildCreateFieldPlanRequest(
  form: FieldPlanDetailsForm,
  projectId: string,
  stateCode: string,
  activities: ActivityMaster[],
  tenantId: string,
): FieldPlanUpsertRequest {
  return {
    FieldPlans: [
      {
        tenantId,
        projectId,
        startDate: toEpoch(form.startDate),
        endDate: toEpoch(form.endDate),
        geographyDetails: planGeography(form, stateCode),
        activities: planActivities(form.activityCodes, activities),
      },
    ],
    apiOperation: "CREATE",
  };
}

/** The stored plan with the form's values over it; the project's dates stretch to cover the plan's. */
export function buildUpdateFieldPlanRequest(
  plan: FieldPlan,
  form: FieldPlanDetailsForm,
  stateCode: string,
  activities: ActivityMaster[],
): FieldPlanUpsertRequest {
  return {
    FieldPlans: [
      {
        ...plan,
        startDate: toEpoch(form.startDate),
        endDate: toEpoch(form.endDate),
        geographyDetails: planGeography(form, plan.geographyDetails?.state || stateCode),
        activities: planActivities(form.activityCodes, activities),
      },
    ],
    isCascadingProjectDateUpdate: true,
    apiOperation: "UPDATE",
  };
}

/** Takes the plan out of draft: its facilities' work can then start. */
export function buildScheduleFieldPlanRequest(plan: FieldPlan): FieldPlanUpsertRequest {
  return {
    FieldPlans: [{ ...plan, status: "SCHEDULED" }],
    isCascadingProjectDateUpdate: true,
    apiOperation: "UPDATE",
  };
}

/** The body of the plan's facility template download: the project's places the plan covers. */
export function buildFieldPlanTemplateRequest(
  projectId: string,
  plan: FieldPlan,
  projectGeography: ProjectGeographyDetails | undefined,
  nameOf: (code: string) => string,
) {
  const districtCodes = plan.geographyDetails?.districts ?? [];
  const blockCodes = plan.geographyDetails?.blocks ?? [];
  const districts = new Map((projectGeography?.districts ?? []).map((district) => [district.code, district]));
  const blocks = new Map((projectGeography?.blocks ?? []).map((block) => [block.code, block]));
  const geography: ProjectGeographyDetails = {
    state: { code: plan.geographyDetails?.state || projectGeography?.state?.code || "" },
    districts: districtCodes.map((code) => districts.get(code) ?? { code }),
    blocks: blockCodes.map((code) => blocks.get(code) ?? { code }),
  };
  return { ...buildFacilityTemplateRequest(projectId, geography, nameOf), fieldplan_id: plan.id };
}

// ---------------------------------------------------------------------------------------------
// ICC templates

const normalize = (value: unknown) => String(value ?? "").trim().toLowerCase();
const systemTypeKey = (value: unknown) => normalize(value).replace(/[\s_-]+/g, "");

/** A capacity as a plain number ("3 kWp" and "3.0" are both "3"), for matching and sending. */
export function normalizeCapacity(value: unknown): string {
  const digits = /[\d.]+/.exec(String(value ?? ""));
  if (!digits) return normalize(value);
  const number = Number(digits[0]);
  return Number.isNaN(number) ? digits[0] : String(number);
}

/** A capacity as shown, with its unit. */
export function capacityLabel(capacity: string): string {
  if (!capacity) return "";
  return /\bkwp\b/i.test(capacity) ? capacity : `${capacity} kWp`;
}

/** The same system type and capacity can hold one regular and one rectification template. */
export function iccRowKey(systemType: string, capacity: string, isRectification: boolean): string {
  return `${systemTypeKey(systemType)}-${normalizeCapacity(capacity)}-${isRectification ? "rectification" : "regular"}`;
}

/** A system type option from MDMS `facility.SystemType`. */
export interface SystemTypeOption {
  code: string;
  name: string;
}

function resolveSystemType(value: string, systemTypes: SystemTypeOption[]): SystemTypeOption {
  const match = systemTypes.find(
    (option) => normalize(option.name) === normalize(value) || normalize(option.code) === normalize(value),
  );
  return { code: match?.code ?? value, name: match?.name ?? value };
}

/** A template's system type may be the code or the name without its "– description" part. */
function matchesSystemType(stored: unknown, row: IccRow): boolean {
  const name = row.systemTypeName.split(/\s+[–—]\s+/)[0];
  return [row.systemTypeCode, name].some((value) => normalize(stored) === normalize(value));
}

function savedTemplateFor(row: IccRow, templates: FieldPlanTemplate[]): FieldPlanTemplate | undefined {
  // A rectification row never takes the regular template, or an upload would replace the wrong one.
  return templates.find(
    (template) =>
      Boolean(template.rectificationSite) === row.isRectification &&
      matchesSystemType(template.systemType, row) &&
      normalizeCapacity(template.totalCapacity) === normalizeCapacity(row.capacity),
  );
}

/**
 * One row per distinct system of the plan's facilities, each with its saved template. Without
 * facilities on record the saved templates make the rows. A rectification row follows its
 * regular one.
 */
export function buildIccRows(
  capacities: SystemTypeCapacity[],
  templates: FieldPlanTemplate[],
  systemTypes: SystemTypeOption[],
): IccRow[] {
  const sources = capacities.length
    ? capacities.map((entry) => ({
        systemType: entry.systemType ?? "",
        capacity: entry.totalSystemCapacity ?? "",
        isRectification: Boolean(entry.rectificationSite),
      }))
    : templates.map((template) => ({
        systemType: template.systemType ?? "",
        capacity: template.totalCapacity ?? "",
        isRectification: Boolean(template.rectificationSite),
      }));

  const rows = new Map<string, IccRow>();
  for (const source of sources) {
    if (!source.systemType) continue;
    const systemType = resolveSystemType(source.systemType, systemTypes);
    const key = iccRowKey(systemType.name, source.capacity, source.isRectification);
    if (rows.has(key)) continue;
    const row: IccRow = {
      key,
      systemTypeCode: systemType.code,
      systemTypeName: systemType.name,
      capacity: source.capacity,
      isRectification: source.isRectification,
    };
    rows.set(key, { ...row, template: savedTemplateFor(row, templates) });
  }

  const list = [...rows.values()];
  const groupOf = (row: IccRow) => iccRowKey(row.systemTypeName, row.capacity, false);
  const groupOrder = new Map<string, number>();
  list.forEach((row, index) => {
    if (!groupOrder.has(groupOf(row))) groupOrder.set(groupOf(row), index);
  });
  return list
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        groupOrder.get(groupOf(a.row))! - groupOrder.get(groupOf(b.row))! ||
        Number(a.row.isRectification) - Number(b.row.isRectification) ||
        a.index - b.index,
    )
    .map(({ row }) => row);
}

/** The name a saved template is shown under: the backend keeps none, so it is made up. */
export function iccTemplateFileName(row: IccRow): string {
  return `${row.systemTypeName}_${row.capacity}.xlsx`.replace(/\s+/g, "_");
}

/** The file the row holds now: one uploaded in this visit, or the saved template. */
export function iccRowFileName(row: IccRow, upload: IccRowUpload | undefined): string | null {
  if (upload) return upload.fileName;
  return row.template ? iccTemplateFileName(row) : null;
}

/** Rectification rows need no template; every other row needs one that passed the checks. */
export function isIccRowComplete(row: IccRow, upload: IccRowUpload | undefined): boolean {
  return row.isRectification || iccRowFileName(row, upload) !== null;
}

export function buildIccReportItem(row: IccRow, fieldPlanId: string, tenantId: string): IccReportItem {
  return {
    id: row.template?.id ?? "",
    systemType: row.systemTypeCode,
    totalSystemCapacity: normalizeCapacity(row.capacity),
    rectificationSite: row.isRectification,
    fieldPlanId,
    tenantId,
  };
}

/** The blank template for the row's capacity, else any of its system type's. */
export function pickIccTemplate(templates: IccTemplate[], row: IccRow): IccTemplate | undefined {
  const sameType = templates.filter((template) => matchesSystemType(template.systemType, row));
  return (
    sameType.find(
      (template) => normalizeCapacity(template.totalSystemCapacity) === normalizeCapacity(row.capacity),
    ) ?? sameType[0]
  );
}

/**
 * Why the ingestion service refused an ICC upload. Besides the usual error bodies it answers a bad
 * request with `{detail: {message, errors: [{index, error}]}}`; the first item's error is the one
 * about the file, as a row is uploaded on its own.
 */
export async function iccUploadErrorMessage(error: unknown): Promise<string | undefined> {
  const message = await blobErrorMessage(error);
  if (message) return message;
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  let body: unknown = data;
  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      body = JSON.parse(await data.text());
    } catch {
      return undefined;
    }
  }
  const detail = (body as { detail?: { message?: unknown; errors?: Array<{ error?: unknown }> } } | undefined)?.detail;
  const first = detail?.errors?.find((entry) => typeof entry?.error === "string")?.error;
  if (typeof first === "string") return first;
  return typeof detail?.message === "string" ? detail.message : undefined;
}

// ---------------------------------------------------------------------------------------------
// Activity assignments

export const ASSIGNMENT_FIELDS: AssignmentField[] = [
  "startDate",
  "endDate",
  "poNumber",
  "organizationId",
  "roleCode",
  "userUuid",
];

let newRowCount = 0;

export function emptyAssignmentRow(activityCode: string): AssignmentRow {
  newRowCount += 1;
  return {
    key: `new-${newRowCount}`,
    activityCode,
    startDate: "",
    endDate: "",
    poNumber: "",
    organizationId: "",
    roleCode: "",
    userUuid: "",
    isEmailSent: false,
  };
}

/** Organisation users who can be picked, with the roles they hold. */
export function toAssignableUsers(orgUsers: OrgUser[]): AssignableUser[] {
  return orgUsers.flatMap((orgUser) => {
    const uuid = orgUser.user?.uuid;
    if (!uuid) return [];
    return [
      {
        uuid,
        name: orgUser.user?.name ?? "",
        emailId: orgUser.user?.emailId ?? "",
        organizationId: orgUser.organizationId ?? "",
        roleCodes: (orgUser.user?.roles ?? []).flatMap((role) => (role.code ? [role.code] : [])),
      },
    ];
  });
}

/** How a user is listed: name and email, as installation-ui shows them. */
export function assignableUserLabel(user: AssignableUser): string {
  return user.emailId ? `${user.name} [${user.emailId}]` : user.name;
}

/** The plan's assignments as table rows, oldest first, and one empty row for an activity with none. */
export function toAssignmentRows(
  activityCodes: string[],
  assignments: ActivityAssignment[],
  users: AssignableUser[],
): AssignmentRow[] {
  return activityCodes.flatMap((activityCode) => {
    const saved = assignments
      .filter((assignment) => assignment.activityCode === activityCode)
      .sort((a, b) => (a.auditDetails?.createdTime ?? 0) - (b.auditDetails?.createdTime ?? 0));
    if (!saved.length) return [emptyAssignmentRow(activityCode)];
    return saved.map((assignment) => ({
      key: assignment.id ?? emptyAssignmentRow(activityCode).key,
      activityCode,
      saved: assignment,
      startDate: toDateInput(assignment.startDate),
      endDate: toDateInput(assignment.endDate),
      poNumber: assignment.pocNumber ?? "",
      organizationId: users.find((user) => user.uuid === assignment.assignedTo)?.organizationId ?? "",
      roleCode: assignment.role?.code ?? "",
      userUuid: assignment.assignedTo ?? "",
      isEmailSent: Boolean(assignment.isEmailSent),
    }));
  });
}

export function isBlankAssignmentRow(row: AssignmentRow): boolean {
  return ASSIGNMENT_FIELDS.every((field) => !row[field]);
}

/**
 * Sets one field of a row. A new organisation clears the user, and so does a role the picked user
 * doesn't hold: the user list depends on both.
 */
export function updateAssignmentRow(
  row: AssignmentRow,
  field: AssignmentField,
  value: string,
  users: AssignableUser[],
): AssignmentRow {
  const next = { ...row, [field]: value };
  if (field === "organizationId" && value !== row.organizationId) next.userUuid = "";
  if (field === "roleCode" && next.userUuid) {
    const user = users.find((candidate) => candidate.uuid === next.userUuid);
    if (value && !user?.roleCodes.includes(value)) next.userUuid = "";
  }
  return next;
}

/**
 * Removes a row: a stored one is kept, marked, to be unassigned on save; a new one goes. An
 * activity left with no row gets an empty one.
 */
export function removeAssignmentRow(rows: AssignmentRow[], key: string): AssignmentRow[] {
  const target = rows.find((row) => row.key === key);
  if (!target) return rows;
  const next = target.saved
    ? rows.map((row) => (row.key === key ? { ...row, removed: true } : row))
    : rows.filter((row) => row.key !== key);
  const hasVisible = next.some((row) => row.activityCode === target.activityCode && !row.removed);
  return hasVisible ? next : [...next, emptyAssignmentRow(target.activityCode)];
}

/** The users who can do the row's work: in its organisation, holding its role. */
export function usersForRow(row: AssignmentRow, users: AssignableUser[]): AssignableUser[] {
  if (!row.organizationId) return [];
  return users.filter(
    (user) => user.organizationId === row.organizationId && (!row.roleCode || user.roleCodes.includes(row.roleCode)),
  );
}

/** Missing fields of every started row; empty rows are left out of the save, not flagged. */
export function validateAssignments(rows: AssignmentRow[]): {
  errors: AssignmentErrors;
  hasErrors: boolean;
  allBlank: boolean;
} {
  const errors: AssignmentErrors = {};
  let allBlank = true;
  for (const row of rows) {
    if (row.removed || isBlankAssignmentRow(row)) continue;
    allBlank = false;
    const missing = ASSIGNMENT_FIELDS.filter((field) => !row[field]);
    if (missing.length) errors[row.key] = Object.fromEntries(missing.map((field) => [field, true]));
  }
  return { errors, hasErrors: Object.keys(errors).length > 0, allBlank };
}

/** Whether every role each activity needs is given to someone. */
export function hasEveryRole(rows: AssignmentRow[], activityCodes: string[], activities: ActivityMaster[]): boolean {
  return activityCodes.every((activityCode) => {
    const needed = activities.find((activity) => activity.code === activityCode)?.roles ?? [];
    const given = new Set(
      rows.filter((row) => row.activityCode === activityCode && !row.removed).map((row) => row.roleCode),
    );
    return needed.every((role) => given.has(role.code));
  });
}

/** The rows as the activity service takes them: new rows to assign, stored ones to update or unassign. */
export function buildAssignmentChanges(
  rows: AssignmentRow[],
  context: { fieldPlanId: string; assignedBy: string; tenantId: string; activities: ActivityMaster[] },
): { create: ActivityAssignment[]; update: ActivityAssignment[]; remove: ActivityAssignment[] } {
  const changes = { create: [] as ActivityAssignment[], update: [] as ActivityAssignment[], remove: [] as ActivityAssignment[] };
  for (const row of rows) {
    if (isBlankAssignmentRow(row) && !row.saved) continue;
    const role = context.activities
      .find((activity) => activity.code === row.activityCode)
      ?.roles.find((candidate) => candidate.code === row.roleCode) ?? { code: row.roleCode, name: row.roleCode };
    const assignment: ActivityAssignment = {
      tenantId: context.tenantId,
      assignedTo: row.userUuid,
      assignedBy: context.assignedBy,
      fieldPlanId: context.fieldPlanId,
      role,
      activityId: row.activityCode,
      pocNumber: row.poNumber,
      startDate: toEpoch(row.startDate),
      endDate: toEpoch(row.endDate),
    };
    if (!row.saved) {
      changes.create.push(assignment);
      continue;
    }
    const stored = { ...row.saved, ...assignment, activityId: row.saved.activityId, activityCode: row.activityCode };
    if (row.removed) changes.remove.push(stored);
    else changes.update.push(stored);
  }
  return changes;
}

/** What the table holds that a save would send, to tell whether leaving loses anything. */
export function assignmentSignature(rows: AssignmentRow[]): string {
  return JSON.stringify(
    rows
      .filter((row) => row.saved || !isBlankAssignmentRow(row))
      .map((row) => [row.saved?.id ?? "", Boolean(row.removed), ...ASSIGNMENT_FIELDS.map((field) => row[field])]),
  );
}
