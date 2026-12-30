/** A state as a project stores it in `geographyDetails`. */
export interface GeographyState {
  code: string;
  name?: string;
}

/** A district as a project stores it in `geographyDetails`; `name` is its `Boundary_` key. */
export interface GeographyDistrict {
  code: string;
  stateCode?: string;
  name?: string;
}

/** A block as a project stores it in `geographyDetails`; `name` is its `Boundary_` key. */
export interface GeographyBlock {
  code: string;
  districtCode?: string;
  stateCode?: string;
  name?: string;
}

/** The project's geography, stored as installation-ui's wizard writes it: whole objects, not codes. */
export interface ProjectGeographyDetails {
  state?: GeographyState;
  districts?: GeographyDistrict[];
  blocks?: GeographyBlock[];
}

/** The fields of a `project/v2/_search` project the PM screens read. Updates send it back whole. */
export interface Project {
  id: string;
  tenantId?: string;
  name?: string;
  projectType?: string;
  startDate?: number;
  endDate?: number;
  address?: { boundaryType?: string; boundary?: string; tenantId?: string; [key: string]: unknown };
  additionalDetails?: {
    geographyDetails?: ProjectGeographyDetails;
    justificationCode?: string;
    /** The number of health facilities in the project. */
    hlsCount?: number;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** The body of `/project/v1/_create` and `/project/v1/_update` besides RequestInfo. */
export interface ProjectUpsertRequest {
  Projects: Array<Omit<Project, "id"> & { id?: string }>;
  apiOperation: "CREATE" | "UPDATE";
  /** On update: move the dates of the project's plans along with its own. */
  isCascadingProjectDateUpdate?: boolean;
}

export interface ProjectUpsertResponse {
  Project?: Project[];
}

/** One option of MDMS `common-masters.ProjectType`. */
export interface ProjectTypeOption {
  code: string;
  name: string;
}

/** Step 1 of the project wizard, as the form holds it. Dates are `yyyy-MM-dd`. */
export interface ProjectDetailsForm {
  projectType: string;
  justificationCode: string;
  startDate: string;
  endDate: string;
}

/** Step 2 of the project wizard: boundary codes. */
export interface GeographyForm {
  stateCode: string;
  districtCodes: string[];
  blockCodes: string[];
}

/** The project the wizard edits, as the backend stores it, with its workflow status. */
export interface ProjectWizardRecord {
  project: Project;
  /** Upper-case workflow status; missing while the project is a draft. */
  status?: string;
}

/** A file the ingestion service sent back: the checked or the processed facility data. */
export interface IngestedFile {
  name: string;
  data: Blob;
  /** How many rows failed validation; 0 once the data is in. */
  errorCount: number;
}

/** One row of `project/v2/_search`: the project with its workflow status beside it. */
export interface ProjectSearchRow {
  project: Project;
  /** Missing until the project leaves draft. */
  status?: string | null;
}

export interface ProjectSearchResponse {
  Project?: ProjectSearchRow[];
  totalCount?: number;
}

export type SortDirection = "ASC" | "DESC";

/** The columns the project list sorts on, server-side. */
export type ProjectSortField = "startDate" | "endDate";

/** A project as the My Projects list shows it. */
export interface ProjectListItem {
  id: string;
  name: string;
  /** The state's boundary code; the screen translates it. */
  stateCode?: string;
  projectType: string;
  startDate: string;
  endDate: string;
  /** Upper-case workflow status; "DRAFT" when the project has none yet. */
  status: string;
  healthFacilitiesCount: number;
}

/** A project as its own page shows it. */
export interface ProjectDetail {
  id: string;
  name: string;
  projectType: string;
  /** Upper-case workflow status; "DRAFT" when the project has none yet. */
  status: string;
  /** Plans can only be added once the project has left draft. */
  isDraft: boolean;
  startDate: string;
  endDate: string;
  stateCode?: string;
  districtsCount: number;
  blocksCount: number;
  justificationCode: string;
}

export interface ProjectListResult {
  projects: ProjectListItem[];
  totalCount: number;
}
