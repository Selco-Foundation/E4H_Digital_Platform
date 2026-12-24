import type { BoundaryHierarchy } from "@/shared";
import { pickErrorMessage } from "@/shared/api/errors";
import type {
  GeographyForm,
  Project,
  ProjectDetailsForm,
  ProjectGeographyDetails,
  ProjectUpsertRequest,
  ProjectWizardRecord,
} from "../types/project";

/** The project wizard's steps, in order. */
export const PROJECT_WIZARD_STEPS = 3;

/** "JUS-" or "SFJ-", five digits, and an optional one-digit revision: JUS-12345, SFJ-12345-1. */
export const JUSTIFICATION_CODE_PATTERN = /^(?:JUS|SFJ)-\d{5}(?:-\d)?$/;

/** The facility data file types the ingestion service reads. */
export const FACILITY_DATA_FILE_TYPES = [".csv", ".xls", ".xlsx"];

export const EMPTY_PROJECT_DETAILS: ProjectDetailsForm = {
  projectType: "",
  justificationCode: "",
  startDate: "",
  endDate: "",
};

export const EMPTY_GEOGRAPHY: GeographyForm = { stateCode: "", districtCodes: [], blockCodes: [] };

/** A project leaves draft once it is scheduled; until then the backend gives it no status. */
export function isScheduledProject(record: ProjectWizardRecord | null | undefined): boolean {
  const status = record?.status?.toUpperCase();
  return Boolean(status) && status !== "DRAFT";
}

/** An epoch as the `yyyy-MM-dd` day it falls on locally; "" without one. */
export function toDateInput(epoch?: number): string {
  if (!epoch) return "";
  const date = new Date(epoch);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** A `yyyy-MM-dd` day as the epoch the backend stores: midnight UTC, as installation-ui sends it. */
export function toEpoch(dateInput: string): number {
  return new Date(dateInput).getTime();
}

export function isJustificationCodeValid(code: string): boolean {
  return JUSTIFICATION_CODE_PATTERN.test(code);
}

/** Every field filled, a valid code, and a start no later than the end. */
export function isProjectDetailsComplete(form: ProjectDetailsForm): boolean {
  return (
    Boolean(form.projectType) &&
    isJustificationCodeValid(form.justificationCode) &&
    Boolean(form.startDate) &&
    Boolean(form.endDate) &&
    form.startDate <= form.endDate
  );
}

/** A state, and at least one district and block. */
export function isGeographyComplete(form: GeographyForm): boolean {
  return Boolean(form.stateCode) && form.districtCodes.length > 0 && form.blockCodes.length > 0;
}

export function toProjectDetailsForm(project: Project): ProjectDetailsForm {
  return {
    projectType: project.projectType ?? "",
    justificationCode: project.additionalDetails?.justificationCode ?? "",
    startDate: toDateInput(project.startDate),
    endDate: toDateInput(project.endDate),
  };
}

export function toGeographyForm(project: Project): GeographyForm {
  const geography = project.additionalDetails?.geographyDetails;
  return {
    stateCode: geography?.state?.code ?? "",
    districtCodes: (geography?.districts ?? []).map((district) => district.code).filter(Boolean),
    blockCodes: (geography?.blocks ?? []).map((block) => block.code).filter(Boolean),
  };
}

/** The districts and blocks a scheduled project already covers: they cannot be removed any more. */
export function lockedGeographyCodes(record: ProjectWizardRecord | null | undefined): Set<string> {
  if (!record || !isScheduledProject(record)) return new Set();
  const { districtCodes, blockCodes } = toGeographyForm(record.project);
  return new Set([...districtCodes, ...blockCodes]);
}

/**
 * Child code to parent code, from the boundary tree and from what the project already stores. The
 * stored geography covers places the boundary tree may leave out: it is narrowed to the user's own
 * jurisdiction, while a project can hold places outside it.
 */
export function boundaryParents(
  hierarchy: BoundaryHierarchy | undefined,
  saved?: ProjectGeographyDetails,
): Map<string, string> {
  const parents = new Map<string, string>();
  for (const district of saved?.districts ?? []) {
    if (district.code && district.stateCode) parents.set(district.code, district.stateCode);
  }
  for (const block of saved?.blocks ?? []) {
    if (block.code && block.districtCode) parents.set(block.code, block.districtCode);
  }
  for (const node of [...(hierarchy?.districts ?? []), ...(hierarchy?.blocks ?? [])]) {
    parents.set(node.code, node.parentCode);
  }
  return parents;
}

/**
 * Drops districts outside the state and blocks outside the districts, as the cascading selects
 * do. A place whose parent is unknown is kept rather than silently lost.
 */
export function pruneGeography(form: GeographyForm, parents: Map<string, string>): GeographyForm {
  const keepUnder = (code: string, allowed: Set<string>) => {
    const parent = parents.get(code);
    return parent === undefined || allowed.has(parent);
  };
  const districtCodes = form.districtCodes.filter((code) => keepUnder(code, new Set([form.stateCode])));
  const districtSet = new Set(districtCodes);
  const blockCodes = form.blockCodes.filter((code) => keepUnder(code, districtSet));
  return { ...form, districtCodes, blockCodes };
}

/**
 * The geography as installation-ui stores it, so either app can open the project: the state with
 * its name, districts and blocks with their parents and `Boundary_` keys. Places the project
 * already stores keep their stored object unchanged.
 */
export function buildGeographyDetails(
  form: GeographyForm,
  parents: Map<string, string>,
  stateName: string,
  saved?: ProjectGeographyDetails,
): ProjectGeographyDetails {
  const savedDistricts = new Map((saved?.districts ?? []).map((district) => [district.code, district]));
  const savedBlocks = new Map((saved?.blocks ?? []).map((block) => [block.code, block]));

  return {
    state: saved?.state?.code === form.stateCode ? saved.state : { code: form.stateCode, name: stateName },
    districts: form.districtCodes.map(
      (code) =>
        savedDistricts.get(code) ?? { code, stateCode: form.stateCode, name: `Boundary_${code}` },
    ),
    blocks: form.blockCodes.map(
      (code) =>
        savedBlocks.get(code) ?? {
          code,
          districtCode: parents.get(code),
          stateCode: form.stateCode,
          name: `Boundary_${code}`,
        },
    ),
  };
}

export function buildCreateProjectRequest(
  details: ProjectDetailsForm,
  geographyDetails: ProjectGeographyDetails,
  tenantId: string,
): ProjectUpsertRequest {
  return {
    Projects: [
      {
        projectType: details.projectType,
        // The backend needs these present, though nothing reads them.
        projectSubType: "PROJECT",
        department: "",
        description: "",
        referenceID: "1",
        parent: "",
        startDate: toEpoch(details.startDate),
        endDate: toEpoch(details.endDate),
        additionalDetails: { geographyDetails, justificationCode: details.justificationCode },
        address: { boundaryType: "State", boundary: geographyDetails.state?.code, tenantId },
        tenantId,
      },
    ],
    apiOperation: "CREATE",
  };
}

/** The stored project with the wizard's values over it; the plans' dates move with the project's. */
export function buildUpdateProjectRequest(
  project: Project,
  details: ProjectDetailsForm,
  geographyDetails: ProjectGeographyDetails,
  tenantId: string,
): ProjectUpsertRequest {
  const stateCode = geographyDetails.state?.code;
  return {
    Projects: [
      {
        ...project,
        projectType: details.projectType,
        startDate: toEpoch(details.startDate),
        endDate: toEpoch(details.endDate),
        additionalDetails: {
          ...project.additionalDetails,
          geographyDetails,
          justificationCode: details.justificationCode,
        },
        address:
          project.address?.boundary === stateCode
            ? project.address
            : { boundaryType: "State", boundary: stateCode, tenantId },
        tenantId,
      },
    ],
    isCascadingProjectDateUpdate: true,
    apiOperation: "UPDATE",
  };
}

const sameCodes = (a: string[], b: string[]) => a.length === b.length && a.every((code) => b.includes(code));

/** Whether the wizard holds anything the stored project doesn't: a new project always has. */
export function hasProjectChanges(
  project: Project | undefined,
  details: ProjectDetailsForm,
  geography: GeographyForm,
): boolean {
  if (!project) return true;
  const storedDetails = toProjectDetailsForm(project);
  const storedGeography = toGeographyForm(project);
  return (
    storedDetails.projectType !== details.projectType ||
    storedDetails.justificationCode !== details.justificationCode ||
    storedDetails.startDate !== details.startDate ||
    storedDetails.endDate !== details.endDate ||
    storedGeography.stateCode !== geography.stateCode ||
    !sameCodes(storedGeography.districtCodes, geography.districtCodes) ||
    !sameCodes(storedGeography.blockCodes, geography.blockCodes)
  );
}

interface TemplateBoundaryNode {
  boundaryCode: string;
  type: string;
  name: string;
  tenantId?: string;
  children?: TemplateBoundaryNode[];
}

/** The body of the facility template download: the project's places as one tree under India. */
export function buildFacilityTemplateRequest(
  projectId: string,
  geography: ProjectGeographyDetails,
  nameOf: (code: string) => string,
): { boundary_data: TemplateBoundaryNode; project_id: string } {
  const blocks = geography.blocks ?? [];
  return {
    boundary_data: {
      boundaryCode: "India",
      type: "country",
      name: "India",
      tenantId: "in",
      children: [
        {
          boundaryCode: geography.state?.code ?? "",
          type: "state",
          name: nameOf(geography.state?.code ?? ""),
          children: (geography.districts ?? []).map((district) => ({
            boundaryCode: district.code,
            type: "district",
            name: nameOf(district.code),
            children: blocks
              .filter((block) => block.districtCode === district.code)
              .map((block) => ({ boundaryCode: block.code, type: "block", name: nameOf(block.code) })),
          })),
        },
      ],
    },
    project_id: projectId,
  };
}

/** The file name from a `Content-Disposition` header, either form; the fallback without one. */
export function fileNameFromDisposition(disposition: string | undefined, fallback: string): string {
  if (!disposition) return fallback;
  const encoded = /filename\*=UTF-8''([^;,\s]+)/i.exec(disposition);
  if (encoded) {
    try {
      return decodeURIComponent(encoded[1]);
    } catch {
      // Fall through to the plain form.
    }
  }
  const plain = /filename\s*=\s*"?([^";,]+)"?/i.exec(disposition);
  return plain?.[1]?.trim() || fallback;
}

/**
 * The message in a failed file request's body. Asked for a file, axios hands back the error body
 * as a Blob too, so its JSON is read out first.
 */
export async function blobErrorMessage(error: unknown): Promise<string | undefined> {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      return pickErrorMessage(JSON.parse(await data.text()));
    } catch {
      return undefined;
    }
  }
  return pickErrorMessage(data);
}
