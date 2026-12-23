import { apiClient, type AuthUser } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";
import type { ProjectSearchResponse, ProjectSortField, SortDirection } from "../types/project";

/** The body of `/project/v2/_search` besides RequestInfo. */
export interface ProjectSearchCriteria {
  Project: {
    id?: string[];
    name?: string;
    subProjectTypeId?: string;
  };
  /** Partial, case-insensitive match on the project's name, type or state. */
  searchText?: string;
}

export interface ProjectSearchOptions {
  tenantId: string;
  limit?: number;
  offset?: number;
  sortBy?: ProjectSortField;
  sortDirection?: SortDirection;
}

export async function searchProjects(
  criteria: ProjectSearchCriteria,
  options: ProjectSearchOptions,
  accessToken: string,
  user?: AuthUser | null,
): Promise<ProjectSearchResponse> {
  const { data } = await apiClient.post<ProjectSearchResponse>(
    "/project/v2/_search",
    { RequestInfo: createRequestInfo(accessToken, user), ...criteria },
    {
      params: {
        tenantId: options.tenantId,
        offset: options.offset ?? 0,
        limit: options.limit ?? 10,
        includeAncestors: false,
        includeDescendants: false,
        ...(options.sortBy ? { sortBy: options.sortBy, sortDirection: options.sortDirection ?? "DESC" } : {}),
      },
    },
  );

  return data;
}
