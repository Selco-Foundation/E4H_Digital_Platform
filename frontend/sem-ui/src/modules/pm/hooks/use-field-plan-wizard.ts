import { fetchMdmsMasters, saveFile, tenantId, useAuthStore } from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createActivityAssignments,
  deleteActivityAssignments,
  searchActivityAssignments,
  updateActivityAssignments,
} from "../services/activity";
import {
  createFieldPlan,
  searchFieldPlanSystemTypeCapacities,
  searchFieldPlanTemplates,
  searchIccTemplates,
  updateFieldPlan,
} from "../services/field-plan";
import { downloadFilestoreFile } from "../services/filestore";
import {
  downloadFieldPlanFacilityTemplate,
  updateIccReports,
  uploadFieldPlanFacilityData,
  uploadIccReports,
  validateFieldPlanFacilityData,
} from "../services/ingestion";
import { searchFieldPlans } from "../services/plan";
import { searchOrganisations, searchOrganisationUsers } from "../services/vendor";
import type {
  ActivityAssignment,
  ActivityMaster,
  AssignableUser,
  FieldPlan,
  FieldPlanUpsertRequest,
  IccRow,
  Organisation,
} from "../types/field-plan";
import type { IngestedFile, ProjectGeographyDetails } from "../types/project";
import { hasPmAccess } from "../utils/access";
import {
  buildFieldPlanTemplateRequest,
  buildIccReportItem,
  iccUploadErrorMessage,
  pickIccTemplate,
  toAssignableUsers,
  type SystemTypeOption,
} from "../utils/field-plan-wizard";
import { blobErrorMessage, fileNameFromDisposition } from "../utils/project-wizard";
import { FacilityTemplateError, toIngestedFile } from "./use-project-wizard";

export const FIELD_PLAN_RECORD_QUERY_KEY = "pm-field-plan-record";
const CAPACITIES_QUERY_KEY = "pm-field-plan-capacities";
const TEMPLATES_QUERY_KEY = "pm-field-plan-templates";
const ASSIGNMENTS_QUERY_KEY = "pm-field-plan-assignments";

/** Everything that shows a field plan: refreshed after the wizard changes one. */
const FIELD_PLAN_QUERY_KEYS = [FIELD_PLAN_RECORD_QUERY_KEY, "pm-field-plan", "pm-field-plans", "pm-project-plans"];

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken, user, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

/** The field plan the wizard edits, whole, as an update has to send it back; `null` if none has that id. */
export function useFieldPlanRecord(fieldPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [FIELD_PLAN_RECORD_QUERY_KEY, stateTenantId, fieldPlanId],
    enabled: enabled && Boolean(fieldPlanId),
    queryFn: async (): Promise<FieldPlan | null> => {
      const data = await searchFieldPlans(
        { tenantId: stateTenantId, ids: [fieldPlanId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      return (data.FieldPlans?.[0] as FieldPlan | undefined) ?? null;
    },
  });
}

/** MDMS `common-masters.Activities`: each activity with the roles its work needs. */
export function useActivityMasters() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-activity-masters", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<ActivityMaster[]> => {
      const masters = await fetchMdmsMasters(stateTenantId, "common-masters", ["Activities"], accessToken!, user);
      return ((masters.Activities ?? []) as Array<Partial<ActivityMaster>>)
        .filter((row): row is Partial<ActivityMaster> & { code: string } => Boolean(row.code))
        .map((row) => ({
          code: row.code,
          name: row.name ?? row.code,
          roles: (row.roles ?? []).filter((role) => role?.code).map((role) => ({ code: role.code, name: role.name ?? role.code })),
        }));
    },
  });
}

/** MDMS `facility.SystemType`, to show a system type's name where only its code is stored. */
export function useSystemTypes() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-system-types", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<SystemTypeOption[]> => {
      const masters = await fetchMdmsMasters(stateTenantId, "facility", ["SystemType"], accessToken!, user);
      return ((masters.SystemType ?? []) as Array<{ code?: string; name?: string }>).flatMap((row) =>
        row.code ? [{ code: row.code, name: row.name ?? row.code }] : [],
      );
    },
  });
}

function useInvalidate(keys: string[]) {
  const queryClient = useQueryClient();
  return () => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

/** Creates the field plan, or updates it, by the request's `apiOperation`; resolves to the saved plan. */
export function useSaveFieldPlan() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate(FIELD_PLAN_QUERY_KEYS);

  return useMutation({
    mutationFn: async (request: FieldPlanUpsertRequest): Promise<FieldPlan> => {
      const save = request.apiOperation === "UPDATE" ? updateFieldPlan : createFieldPlan;
      const data = await save(request, accessToken!, user);
      const saved = data.FieldPlans?.[0];
      if (!saved?.id) throw new Error("The field plan was not saved");
      return saved;
    },
    onSuccess: () => invalidate(),
  });
}

interface FieldPlanTemplateDownload {
  projectId: string;
  plan: FieldPlan;
  projectGeography: ProjectGeographyDetails | undefined;
  nameOf: (code: string) => string;
}

/** Downloads the plan's facility template and saves it. */
export function useDownloadFieldPlanTemplate() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async ({ projectId, plan, projectGeography, nameOf }: FieldPlanTemplateDownload) => {
      const response = await downloadFieldPlanFacilityTemplate(
        buildFieldPlanTemplateRequest(projectId, plan, projectGeography, nameOf),
        accessToken!,
        user,
      );
      saveFile(response.data, fileNameFromDisposition(response.headers["content-disposition"], "download.xlsx"));
    },
  });
}

/**
 * Uploads the plan's filled-in facility data: checks it first, and only when every row passes
 * adds the facilities. Resolves as the project wizard's upload does.
 */
export function useUploadFieldPlanFacilityData() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([CAPACITIES_QUERY_KEY]);

  return useMutation({
    mutationFn: async ({ file, fieldPlanId }: { file: File; fieldPlanId: string }): Promise<IngestedFile> => {
      let checked: IngestedFile;
      try {
        checked = toIngestedFile(await validateFieldPlanFacilityData(file, fieldPlanId, accessToken!, user), file.name);
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          throw new FacilityTemplateError((await blobErrorMessage(error)) ?? "");
        }
        throw error;
      }
      if (checked.errorCount > 0) return checked;

      const uploaded = await uploadFieldPlanFacilityData(checked.data, fieldPlanId, accessToken!, user);
      return { ...toIngestedFile(uploaded, checked.name), errorCount: 0 };
    },
    onSuccess: (result) => {
      if (result.errorCount === 0) void invalidate();
    },
  });
}

/** The distinct systems of the plan's uploaded facilities: the ICC step's rows. */
export function useSystemTypeCapacities(fieldPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [CAPACITIES_QUERY_KEY, stateTenantId, fieldPlanId],
    enabled: enabled && Boolean(fieldPlanId),
    queryFn: async () => {
      const data = await searchFieldPlanSystemTypeCapacities(fieldPlanId!, stateTenantId, accessToken!, user);
      return data.systemTypeCapacities ?? [];
    },
  });
}

/** The ICC templates already filled in for the plan. */
export function useFieldPlanTemplates(fieldPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [TEMPLATES_QUERY_KEY, stateTenantId, fieldPlanId],
    enabled: enabled && Boolean(fieldPlanId),
    queryFn: async () => {
      const data = await searchFieldPlanTemplates(fieldPlanId!, stateTenantId, accessToken!, user);
      return data.FieldPlanTemplates ?? [];
    },
  });
}

/** There is no blank ICC template for the row's system type. */
export class MissingIccTemplateError extends Error {}

/** Finds the blank ICC template for a row's system and saves it. */
export function useDownloadIccTemplate() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async ({ row, fileName }: { row: IccRow; fileName: string }) => {
      const data = await searchIccTemplates(row.systemTypeCode, accessToken!, user);
      const template = pickIccTemplate(data.iccTemplates ?? [], row);
      if (!template?.fileStoreId) throw new MissingIccTemplateError();
      saveFile(await downloadFilestoreFile(template.fileStoreId, tenantId()), fileName);
    },
  });
}

/** The ICC template failed the checks: `file` is it sent back with the problems marked. */
export interface IccUploadResult {
  errorFile?: IngestedFile;
}

/**
 * Stores a row's filled-in ICC template, replacing the saved one if there is one. A file that
 * fails the checks resolves with the marked file and stores nothing; any other refusal rejects
 * with the service's message.
 */
export function useUploadIccTemplate() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([TEMPLATES_QUERY_KEY]);

  return useMutation({
    mutationFn: async ({ row, file, fieldPlanId }: { row: IccRow; file: File; fieldPlanId: string }): Promise<IccUploadResult> => {
      const upload = row.template?.id ? updateIccReports : uploadIccReports;
      let response;
      try {
        response = await upload([buildIccReportItem(row, fieldPlanId, tenantId())], [file], accessToken!, user);
      } catch (error) {
        const message = await iccUploadErrorMessage(error);
        throw message ? new Error(message) : error;
      }
      const result = toIngestedFile(response, file.name);
      return result.errorCount > 0 ? { errorFile: result } : {};
    },
    onSuccess: (result) => {
      if (!result.errorFile) void invalidate();
    },
  });
}

/** The vendor organisations, and every user of theirs who can be given work. */
export function useAssignableUsers() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-assignable-users", stateTenantId],
    enabled,
    queryFn: async (): Promise<{ organisations: Organisation[]; users: AssignableUser[] }> => {
      const organisations = (await searchOrganisations(stateTenantId, accessToken!, user)).organisations ?? [];
      const organizationIds = organisations.map((organisation) => organisation.id).filter(Boolean);
      if (!organizationIds.length) return { organisations, users: [] };
      const data = await searchOrganisationUsers({ tenantId: stateTenantId, organizationIds }, accessToken!, user);
      return { organisations, users: toAssignableUsers(data.OrgUsers ?? []) };
    },
  });
}

/** Who is assigned to the plan's activities. */
export function useActivityAssignments(fieldPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [ASSIGNMENTS_QUERY_KEY, stateTenantId, fieldPlanId],
    enabled: enabled && Boolean(fieldPlanId),
    queryFn: async () => {
      const data = await searchActivityAssignments(
        { tenantId: stateTenantId, fieldPlanIds: [fieldPlanId!] },
        accessToken!,
        user,
      );
      return data.ActivityAssignment ?? [];
    },
  });
}

/** Sends the table's changes: new assignments, then updates, then the removed ones. */
export function useSaveActivityAssignments() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([ASSIGNMENTS_QUERY_KEY]);

  return useMutation({
    mutationFn: async (changes: {
      create: ActivityAssignment[];
      update: ActivityAssignment[];
      remove: ActivityAssignment[];
    }) => {
      if (changes.create.length) await createActivityAssignments(changes.create, accessToken!, user);
      if (changes.update.length) await updateActivityAssignments(changes.update, accessToken!, user);
      if (changes.remove.length) await deleteActivityAssignments(changes.remove, accessToken!, user);
    },
    onSettled: () => invalidate(),
  });
}
