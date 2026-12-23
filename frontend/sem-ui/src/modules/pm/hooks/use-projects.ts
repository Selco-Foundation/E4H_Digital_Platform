import { tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchProjects } from "../services/project";
import type { ProjectListResult, ProjectSortField, SortDirection } from "../types/project";
import { hasPmAccess } from "../utils/access";
import { toProjectListItem } from "../utils/project-mapping";

export interface UseProjectsOptions {
  /** Partial, case-insensitive match on the project's name, type or state. */
  searchText?: string;
  pageOffset?: number;
  pageSize?: number;
  sortBy?: ProjectSortField;
  sortDirection?: SortDirection;
}

/** The top-level projects (not their sub-projects), as installation-ui's My Projects lists them. */
export function useProjects(options: UseProjectsOptions = {}) {
  const { searchText, pageOffset = 0, pageSize = 10, sortBy, sortDirection } = options;
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-projects", stateTenantId, searchText, pageOffset, pageSize, sortBy, sortDirection],
    enabled: Boolean(accessToken && hasPmAccess(user?.roles)),
    // Paging and sorting keep the current rows on screen until the next page arrives.
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<ProjectListResult> => {
      const data = await searchProjects(
        {
          Project: { subProjectTypeId: "PROJECT" },
          ...(searchText ? { searchText } : {}),
        },
        { tenantId: stateTenantId, limit: pageSize, offset: pageOffset, sortBy, sortDirection },
        accessToken!,
        user,
      );

      return {
        projects: (data.Project ?? []).map(toProjectListItem),
        totalCount: data.totalCount ?? 0,
      };
    },
  });
}
