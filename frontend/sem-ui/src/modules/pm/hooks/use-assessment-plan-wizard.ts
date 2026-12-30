import { saveFile, tenantId, useAuthStore } from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createAssessmentPlan, updateAssessmentPlan } from "../services/assessment-plan";
import {
  applyAssessmentFacilityData,
  downloadAssessmentFacilityTemplate,
  validateAssessmentFacilityData,
} from "../services/ingestion";
import { searchAssessmentPlans } from "../services/plan";
import type { AssessmentPlan, AssessmentPlanUpsertRequest } from "../types/assessment-plan";
import type { IngestedFile, ProjectGeographyDetails } from "../types/project";
import { hasPmAccess } from "../utils/access";
import { buildAssessmentTemplateRequest } from "../utils/assessment-plan-wizard";
import { blobErrorMessage, fileNameFromDisposition } from "../utils/project-wizard";
import { FacilityTemplateError, toIngestedFile } from "./use-project-wizard";

export const ASSESSMENT_PLAN_RECORD_QUERY_KEY = "pm-assessment-plan-record";

/** Everything that shows an assessment plan: refreshed after the wizard changes one. */
const ASSESSMENT_PLAN_QUERY_KEYS = [ASSESSMENT_PLAN_RECORD_QUERY_KEY, "pm-assessment-plan", "pm-project-plans"];

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken, user, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

function useInvalidate(keys: string[]) {
  const queryClient = useQueryClient();
  return () => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

/**
 * The assessment plan the wizard edits, whole, as an update has to send it back, with its
 * assessors and facility count; `null` if none has that id.
 */
export function useAssessmentPlanRecord(assessmentPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [ASSESSMENT_PLAN_RECORD_QUERY_KEY, stateTenantId, assessmentPlanId],
    enabled: enabled && Boolean(assessmentPlanId),
    queryFn: async (): Promise<AssessmentPlan | null> => {
      const data = await searchAssessmentPlans(
        { tenantId: stateTenantId, ids: [assessmentPlanId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      return (data.plans?.[0] as AssessmentPlan | undefined) ?? null;
    },
  });
}

/** Creates the plan, or updates it when the request's plan has an id; resolves to the saved plan. */
export function useSaveAssessmentPlan() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate(ASSESSMENT_PLAN_QUERY_KEYS);

  return useMutation({
    mutationFn: async (request: AssessmentPlanUpsertRequest): Promise<AssessmentPlan> => {
      const save = request.plan.id ? updateAssessmentPlan : createAssessmentPlan;
      const data = await save(request, accessToken!, user);
      if (!data.plan?.id) throw new Error("The assessment plan was not saved");
      return data.plan;
    },
    onSuccess: () => invalidate(),
  });
}

interface AssessmentTemplateDownload {
  projectId: string;
  plan: AssessmentPlan;
  projectGeography: ProjectGeographyDetails | undefined;
  nameOf: (code: string) => string;
}

/** Downloads the plan's facility template and saves it. */
export function useDownloadAssessmentTemplate() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async ({ projectId, plan, projectGeography, nameOf }: AssessmentTemplateDownload) => {
      const response = await downloadAssessmentFacilityTemplate(
        buildAssessmentTemplateRequest(projectId, plan, projectGeography, nameOf),
        accessToken!,
        user,
      );
      saveFile(response.data, fileNameFromDisposition(response.headers["content-disposition"], "download.xlsx"));
    },
  });
}

/**
 * Uploads the plan's filled-in facility template: checks it first, and only when every row passes
 * includes the facilities. Resolves as the project wizard's upload does, and refreshes the plan so
 * its facility count is current.
 */
export function useUploadAssessmentFacilityData() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([ASSESSMENT_PLAN_RECORD_QUERY_KEY]);

  return useMutation({
    mutationFn: async ({
      file,
      planId,
      projectId,
    }: {
      file: File;
      planId: string;
      projectId: string;
    }): Promise<IngestedFile> => {
      let checked: IngestedFile;
      try {
        checked = toIngestedFile(
          await validateAssessmentFacilityData(file, planId, projectId, accessToken!, user),
          file.name,
        );
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          throw new FacilityTemplateError((await blobErrorMessage(error)) ?? "");
        }
        throw error;
      }
      if (checked.errorCount > 0) return checked;

      const applied = await applyAssessmentFacilityData(checked.data, planId, projectId, accessToken!, user);
      return { ...toIngestedFile(applied, checked.name), errorCount: 0 };
    },
    onSuccess: (result) => {
      if (result.errorCount === 0) void invalidate();
    },
  });
}
