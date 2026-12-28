import type { AmcConfiguration, AmcGeographyForm, AmcVendorUsers } from "../types/amc-plan";
import type {
  ActivityMaster,
  AssignableUser,
  AssignmentErrors,
  AssignmentField,
  AssignmentRow,
  Organisation,
} from "../types/field-plan";
import type { ProjectGeographyDetails } from "../types/project";
import { emptyAssignmentRow } from "./field-plan-wizard";
import { buildFacilityTemplateRequest } from "./project-wizard";

export const AMC_WIZARD_STEPS = 3;

/** The AMC template is an Excel workbook. */
export const AMC_FILE_TYPES = [".xlsx"];

/** The MDMS activity whose roles the AMC's users take. */
export const AMC_ACTIVITY_CODE = "AMC";

/** An AMC user has a PO number, organisation, role and user: no dates. */
export const AMC_USER_FIELDS: AssignmentField[] = ["poNumber", "organizationId", "roleCode", "userUuid"];

export const EMPTY_AMC_GEOGRAPHY: AmcGeographyForm = { districtCodes: [], blockCodes: [] };

/** Both a district and a block are needed. */
export function isAmcGeographyComplete(form: AmcGeographyForm): boolean {
  return form.districtCodes.length > 0 && form.blockCodes.length > 0;
}

const storedCode = (value: unknown): string =>
  typeof value === "string" ? value : ((value as { code?: string } | null)?.code ?? "");

/** The places an existing AMC covers; older records keep them as JSON text. */
export function toAmcGeographyForm(configuration: AmcConfiguration | null | undefined): AmcGeographyForm {
  let geography = configuration?.geographyDetails;
  if (typeof geography === "string") {
    try {
      geography = JSON.parse(geography) as AmcConfiguration["geographyDetails"];
    } catch {
      geography = null;
    }
  }
  if (!geography || typeof geography === "string") return EMPTY_AMC_GEOGRAPHY;
  return {
    districtCodes: (geography.districts ?? []).map(storedCode).filter(Boolean),
    blockCodes: (geography.blocks ?? []).map(storedCode).filter(Boolean),
  };
}

/**
 * An existing AMC's users as table rows, oldest first; one empty row when it has none. The
 * organisation isn't stored with the assignment, so it is the user's own.
 */
export function toAmcUserRows(configuration: AmcConfiguration | null | undefined, users: AssignableUser[]): AssignmentRow[] {
  const assignments = [...(configuration?.assignments ?? [])]
    .filter((assignment) => assignment.assignedUser)
    .sort((a, b) => (a.auditDetails?.createdTime ?? 0) - (b.auditDetails?.createdTime ?? 0));
  if (!assignments.length) return [emptyAssignmentRow(AMC_ACTIVITY_CODE)];
  return assignments.map((assignment) => ({
    ...emptyAssignmentRow(AMC_ACTIVITY_CODE),
    poNumber: assignment.pocNumber ?? "",
    organizationId: users.find((user) => user.uuid === assignment.assignedUser)?.organizationId ?? "",
    roleCode: assignment.role?.code ?? "",
    userUuid: assignment.assignedUser ?? "",
  }));
}

const isBlankAmcRow = (row: AssignmentRow) => AMC_USER_FIELDS.every((field) => !row[field]);

/** The rows that will be sent: neither removed nor left empty. */
export function filledAmcRows(rows: AssignmentRow[]): AssignmentRow[] {
  return rows.filter((row) => !row.removed && !isBlankAmcRow(row));
}

/**
 * Missing fields of every started row, and whether the PO numbers differ: an AMC is bought on one
 * purchase order. Empty rows are left out, not flagged.
 */
export function validateAmcUsers(rows: AssignmentRow[]): {
  errors: AssignmentErrors;
  hasMissing: boolean;
  hasMixedPoNumbers: boolean;
} {
  const errors: AssignmentErrors = {};
  const filled = filledAmcRows(rows);
  for (const row of filled) {
    const missing = AMC_USER_FIELDS.filter((field) => !row[field]);
    if (missing.length) errors[row.key] = Object.fromEntries(missing.map((field) => [field, true]));
  }
  const poNumbers = new Set(filled.map((row) => row.poNumber.trim()).filter(Boolean));
  return { errors, hasMissing: Object.keys(errors).length > 0, hasMixedPoNumbers: poNumbers.size > 1 };
}

interface UserInfoContext {
  users: AssignableUser[];
  organisations: Organisation[];
  activity: ActivityMaster | undefined;
  projectId: string;
  assignedBy: string;
}

/** The filled-in rows as the AMC ingestion's `user_info_list`: users grouped by organisation. */
export function buildAmcUserInfoList(rows: AssignmentRow[], context: UserInfoContext): AmcVendorUsers[] {
  const byOrganisation = new Map<string, AmcVendorUsers>();
  for (const row of filledAmcRows(rows)) {
    const organisation = context.organisations.find((candidate) => candidate.id === row.organizationId);
    const organisationName = organisation?.name ?? row.organizationId;
    const user = context.users.find((candidate) => candidate.uuid === row.userUuid);
    const role = context.activity?.roles.find((candidate) => candidate.code === row.roleCode) ?? {
      code: row.roleCode,
      name: row.roleCode,
    };
    const vendor = byOrganisation.get(row.organizationId) ?? {
      vendorId: row.organizationId,
      vendor: organisationName,
      activityCode: AMC_ACTIVITY_CODE,
      users: [],
    };
    vendor.users.push({
      uuid: row.userUuid,
      name: user?.name ?? "",
      emailId: user?.emailId ?? "",
      assignedTo: row.userUuid,
      assignedBy: context.assignedBy,
      projectId: context.projectId,
      activityId: AMC_ACTIVITY_CODE,
      activityCode: AMC_ACTIVITY_CODE,
      pocNumber: row.poNumber.trim(),
      organizationId: row.organizationId,
      organizationName: organisationName,
      role,
      roles: [role],
    });
    byOrganisation.set(row.organizationId, vendor);
  }
  return [...byOrganisation.values()];
}

/** The project's places the AMC covers, with what the project stores about each. */
function amcGeography(form: AmcGeographyForm, projectGeography: ProjectGeographyDetails | undefined): ProjectGeographyDetails {
  const districts = new Map((projectGeography?.districts ?? []).map((district) => [district.code, district]));
  const blocks = new Map((projectGeography?.blocks ?? []).map((block) => [block.code, block]));
  return {
    state: { code: projectGeography?.state?.code ?? "" },
    districts: form.districtCodes.map((code) => districts.get(code) ?? { code }),
    blocks: form.blockCodes.map((code) => blocks.get(code) ?? { code }),
  };
}

/** The body of the AMC template download: the AMC's places, and its users. */
export function buildAmcTemplateRequest(
  projectId: string,
  form: AmcGeographyForm,
  projectGeography: ProjectGeographyDetails | undefined,
  nameOf: (code: string) => string,
  userInfoList: AmcVendorUsers[],
) {
  return {
    ...buildFacilityTemplateRequest(projectId, amcGeography(form, projectGeography), nameOf),
    user_info_list: userInfoList,
  };
}

/** The AMC's places as its ingestion stores them: codes only. */
export function toAmcGeographyDetails(form: AmcGeographyForm, stateCode: string) {
  return { state: stateCode, districts: form.districtCodes, blocks: form.blockCodes };
}
