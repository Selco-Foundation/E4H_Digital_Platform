import {
  fetchBoundaryRelations,
  fetchMdmsMasters,
  saveFile,
  tenantId,
  useAuthStore,
  useJurisdictionStore,
} from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  downloadProjectFacilityTemplate,
  uploadProjectFacilityData,
  validateProjectFacilityData,
} from "../services/ingestion";
import { createProject, searchProjects, updateProject, updateProjectWorkflow } from "../services/project";
import type {
  IngestedFile,
  Project,
  ProjectGeographyDetails,
  ProjectTypeOption,
  ProjectUpsertRequest,
  ProjectWizardRecord,
} from "../types/project";
import { hasPmAccess } from "../utils/access";
import { pmJurisdictionCodes, type JurisdictionScope } from "../utils/jurisdiction";
import { blobErrorMessage, buildFacilityTemplateRequest, fileNameFromDisposition } from "../utils/project-wizard";

export const PROJECT_RECORD_QUERY_KEY = "pm-project-record";

/** Everything that shows a project: refreshed after the wizard changes one. */
const PROJECT_QUERY_KEYS = [PROJECT_RECORD_QUERY_KEY, "pm-project", "pm-projects"];

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken, user, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

function useInvalidateProjects() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(PROJECT_QUERY_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

/** The project the wizard edits, whole, as an update has to send it back; `null` if none has that id. */
export function useProjectRecord(projectId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [PROJECT_RECORD_QUERY_KEY, stateTenantId, projectId],
    enabled: enabled && Boolean(projectId),
    queryFn: async (): Promise<ProjectWizardRecord | null> => {
      const data = await searchProjects(
        { Project: { id: [projectId!] } },
        { tenantId: stateTenantId, limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      const row = data.Project?.[0];
      return row ? { project: row.project, status: row.status ?? undefined } : null;
    },
  });
}

/** MDMS `common-masters.ProjectType`. A project stores the type's name, so that is the code too. */
export function useProjectTypes() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-project-types", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ProjectTypeOption[]> => {
      const masters = await fetchMdmsMasters(stateTenantId, "common-masters", ["ProjectType"], accessToken!, user);
      return ((masters.ProjectType ?? []) as Array<{ name?: string }>)
        .map((row) => row.name)
        .filter((name): name is string => Boolean(name))
        .map((name) => ({ code: name, name }));
    },
  });
}

/** The boundary codes of the user's Project Manager grants; null when nothing is narrowed. */
function usePmJurisdictionCodes() {
  // The raw grants, with the roles each was made for; refreshed on every page load.
  const grants = useJurisdictionStore((state) => state.hrmsUser?.jurisdictions);
  return useMemo(() => pmJurisdictionCodes(grants), [grants]);
}

/**
 * The places the user may put new work in: those under their Project Manager grants, or every
 * place when none applies (not known yet is no reason to block the wizard). Grants for the user's
 * other roles don't count. It narrows what is offered; it doesn't stop anything.
 */
export function useWizardBoundaries() {
  const { accessToken, user, enabled } = useSession();
  const codes = usePmJurisdictionCodes() ?? [];

  return useQuery({
    queryKey: ["pm-wizard-boundaries", [...codes].sort().join(",")],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: () => fetchBoundaryRelations(codes, accessToken!, user),
  });
}

/**
 * The user's Project Manager areas, for the plan wizards to narrow a project's places by. Nothing
 * is narrowed when no grant applies to the role, or when the areas can't be read.
 */
export function usePmJurisdictionScope(): JurisdictionScope {
  const scoped = usePmJurisdictionCodes() !== null;
  const boundaries = useWizardBoundaries();

  const unscoped = !scoped || boundaries.isError;
  const areas = unscoped ? null : (boundaries.data ?? null);
  const isLoading = !unscoped && boundaries.isLoading;
  // One object per answer, so the steps' narrowed lists aren't rebuilt on every render.
  return useMemo(() => ({ areas, isLoading }), [areas, isLoading]);
}

/** Creates the project, or updates it, by the request's `apiOperation`; resolves to the saved project. */
export function useSaveProject() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidateProjects();

  return useMutation({
    mutationFn: async (request: ProjectUpsertRequest): Promise<Project> => {
      const save = request.apiOperation === "UPDATE" ? updateProject : createProject;
      const data = await save(request, accessToken!, user);
      const saved = data.Project?.[0];
      if (!saved?.id) throw new Error("The project was not saved");
      return saved;
    },
    onSuccess: () => invalidate(),
  });
}

/** Takes the project out of draft: scheduled, it is open for plans. */
export function useScheduleProject() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidateProjects();

  return useMutation({
    mutationFn: (projectId: string) =>
      updateProjectWorkflow(
        { projectId, workflow: { action: "SCHEDULED", comment: "Schedule Project" } },
        accessToken!,
        user,
      ),
    onSuccess: () => invalidate(),
  });
}

interface FacilityTemplateDownload {
  projectId: string;
  geography: ProjectGeographyDetails;
  /** A boundary code's display name. */
  nameOf: (code: string) => string;
}

/** Downloads the project's facility data template and saves it. */
export function useDownloadFacilityTemplate() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async ({ projectId, geography, nameOf }: FacilityTemplateDownload) => {
      const response = await downloadProjectFacilityTemplate(
        buildFacilityTemplateRequest(projectId, geography, nameOf),
        accessToken!,
        user,
      );
      saveFile(response.data, fileNameFromDisposition(response.headers["content-disposition"], "download.xlsx"));
    },
  });
}

/** The service could not read the file as the template: the message says why. */
export class FacilityTemplateError extends Error {}

/** An ingestion service answer as a file, with the failing row count its header gives. */
export function toIngestedFile(response: { data: Blob; headers: Record<string, unknown> }, fallbackName: string) {
  const headers = response.headers as Record<string, string | undefined>;
  const errorCount = Number.parseInt(headers["x-error-count"] ?? "0", 10);
  return {
    name: fileNameFromDisposition(headers["content-disposition"], fallbackName),
    data: response.data,
    errorCount: Number.isFinite(errorCount) ? errorCount : 0,
  };
}

/**
 * Uploads filled-in facility data: checks it first, and only when every row passes creates the
 * facilities. Resolves to the file the service sent back, with the failing rows marked when there
 * are any. A file that isn't the template rejects with {@link FacilityTemplateError}.
 */
export function useUploadFacilityData() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidateProjects();

  return useMutation({
    mutationFn: async ({ file, projectId }: { file: File; projectId: string }): Promise<IngestedFile> => {
      let checked: IngestedFile;
      try {
        checked = toIngestedFile(await validateProjectFacilityData(file, projectId, accessToken!, user), file.name);
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          throw new FacilityTemplateError((await blobErrorMessage(error)) ?? "");
        }
        throw error;
      }
      if (checked.errorCount > 0) return checked;

      const uploaded = await uploadProjectFacilityData(checked.data, projectId, accessToken!, user);
      return { ...toIngestedFile(uploaded, checked.name), errorCount: 0 };
    },
    onSuccess: (result) => {
      if (result.errorCount === 0) void invalidate();
    },
  });
}
