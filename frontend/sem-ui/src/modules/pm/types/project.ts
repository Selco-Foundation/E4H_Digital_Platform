/** The fields of a `project/v2/_search` project the PM screens read. */
export interface Project {
  id: string;
  tenantId?: string;
  name?: string;
  projectType?: string;
  startDate?: number;
  endDate?: number;
  additionalDetails?: {
    geographyDetails?: {
      state?: { code?: string };
      districts?: unknown[];
      blocks?: unknown[];
    };
    justificationCode?: string;
    /** The number of health facilities in the project. */
    hlsCount?: number;
    [key: string]: unknown;
  };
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
