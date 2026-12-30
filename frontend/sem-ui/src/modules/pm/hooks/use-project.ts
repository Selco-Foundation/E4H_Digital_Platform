import { tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchProjects } from "../services/project";
import type { ProjectDetail } from "../types/project";
import { hasPmAccess } from "../utils/access";
import { toProjectDetail } from "../utils/project-mapping";

/** One project, for its own pages; `null` when no project has that id. */
export function useProject(projectId: string | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-project", stateTenantId, projectId],
    enabled: Boolean(accessToken && projectId && hasPmAccess(user?.roles)),
    queryFn: async (): Promise<ProjectDetail | null> => {
      const data = await searchProjects(
        { Project: { id: [projectId!] } },
        { tenantId: stateTenantId, limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const row = data.Project?.[0];
      return row ? toProjectDetail(row) : null;
    },
  });
}
