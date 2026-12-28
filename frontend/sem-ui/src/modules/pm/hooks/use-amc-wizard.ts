import { saveFile, tenantId, useAuthStore } from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { searchAmcConfigurations } from "../services/amc";
import {
  downloadAmcFacilityTemplate,
  uploadAmcFacilityData,
  validateAmcFacilityData,
  type AmcFacilityTemplateRequest,
  type AmcIngestRequest,
} from "../services/ingestion";
import { searchAmcPlans } from "../services/plan";
import type { AmcConfiguration } from "../types/amc-plan";
import type { AmcPlanSearchResponse } from "../types/plan";
import type { IngestedFile } from "../types/project";
import { hasPmAccess } from "../utils/access";
import { blobErrorMessage, fileNameFromDisposition } from "../utils/project-wizard";
import { FacilityTemplateError, toIngestedFile } from "./use-project-wizard";

export const AMC_PLAN_RECORD_QUERY_KEY = "pm-amc-plan-record";
export const AMC_CONFIGURATION_QUERY_KEY = "pm-amc-configuration";

type AmcPlan = NonNullable<AmcPlanSearchResponse["AmcPlans"]>[number];

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken, user, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

/** The AMC plan opened from its project, for its name; `null` if none has that id. */
export function useAmcPlanRecord(amcPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_PLAN_RECORD_QUERY_KEY, stateTenantId, amcPlanId],
    enabled: enabled && Boolean(amcPlanId),
    queryFn: async (): Promise<AmcPlan | null> => {
      const data = await searchAmcPlans(
        { tenantId: stateTenantId, ids: [amcPlanId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      return data.AmcPlans?.[0] ?? null;
    },
  });
}

/**
 * One configuration of the AMC plan, to start the wizard from its places and users: every
 * configuration of a plan carries the same. `null` while the plan has none.
 */
export function useAmcConfiguration(amcPlanId: string | undefined) {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: [AMC_CONFIGURATION_QUERY_KEY, stateTenantId, amcPlanId],
    enabled: enabled && Boolean(amcPlanId),
    queryFn: async (): Promise<AmcConfiguration | null> => {
      const data = await searchAmcConfigurations(
        { tenantId: stateTenantId, amcPlanIds: [amcPlanId!] },
        { limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      return data.AmcConfigurations?.[0] ?? null;
    },
  });
}

/** Downloads the AMC facility template and saves it. */
export function useDownloadAmcTemplate() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async (request: AmcFacilityTemplateRequest) => {
      const response = await downloadAmcFacilityTemplate(request, accessToken!, user);
      saveFile(response.data, fileNameFromDisposition(response.headers["content-disposition"], "download.xlsx"));
    },
  });
}

/**
 * Uploads the filled-in AMC template: checks it first, and only when every row passes creates
 * the facilities' AMC. Resolves as the project wizard's upload does; a file the service can't
 * read rejects with {@link FacilityTemplateError}.
 */
export function useUploadAmcFacilityData() {
  const { accessToken, user } = useSession();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ file, request }: { file: File; request: AmcIngestRequest }): Promise<IngestedFile> => {
      let checked: IngestedFile;
      try {
        checked = toIngestedFile(
          await validateAmcFacilityData(file, request.projectId, request.userInfoList, accessToken!, user),
          file.name,
        );
      } catch (error) {
        if ((error as { response?: { status?: number } })?.response?.status === 400) {
          throw new FacilityTemplateError((await blobErrorMessage(error)) ?? "");
        }
        throw error;
      }
      if (checked.errorCount > 0) return checked;

      const uploaded = await uploadAmcFacilityData(checked.data, request, accessToken!, user);
      return { ...toIngestedFile(uploaded, checked.name), errorCount: 0 };
    },
    onSuccess: (result) => {
      if (result.errorCount > 0) return;
      // The project's AMC list and the AMC itself show the new facilities.
      for (const key of [AMC_PLAN_RECORD_QUERY_KEY, AMC_CONFIGURATION_QUERY_KEY, "pm-project-plans"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
