import { fetchMdmsMasters, saveFile, tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  bulkUpdateFacilityDecisions,
  fetchAssessmentFacilityDetail,
  searchAssessmentFacilities,
  updateFacilityDecision,
} from "../services/assessment-facility";
import { fetchAssessmentPlanDetail, markAssessmentPlanComplete } from "../services/assessment-plan";
import { exportAssessmentPlanFacilities } from "../services/ingestion";
import type {
  AssessmentFacilityFilterQuery,
  AssessmentFacilityPage,
  AssessmentPlanDetail,
  FacilityDecision,
  FacilityMasterOption,
} from "../types/assessment-details";
import type {
  AssessmentFacilityDetail,
  AssessmentFormSchema,
  AssessmentSubmission,
} from "../types/assessment-facility-details";
import { hasPmAccess } from "../utils/access";
import { toAssessmentFacility } from "../utils/assessment-details";
import { toAssessmentFacilityDetail } from "../utils/assessment-facility-details";
import { fileNameFromDisposition } from "../utils/project-wizard";
import { ASSESSMENT_PLAN_RECORD_QUERY_KEY } from "./use-assessment-plan-wizard";

/** The plan with its counts; the wizard refreshes this key too after it saves the plan. */
export const ASSESSMENT_PLAN_DETAIL_QUERY_KEY = "pm-assessment-plan";
export const ASSESSMENT_FACILITIES_QUERY_KEY = "pm-assessment-facilities";
export const ASSESSMENT_FACILITY_DETAIL_QUERY_KEY = "pm-assessment-facility";

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  return { accessToken, user, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

function useInvalidate(keys: string[]) {
  const queryClient = useQueryClient();
  return () => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}

/** One assessment plan, whole, with its counts and assessors; `null` if none has that id. */
export function useAssessmentPlanDetail(planId: string | undefined) {
  const { accessToken, user, enabled } = useSession();

  return useQuery({
    queryKey: [ASSESSMENT_PLAN_DETAIL_QUERY_KEY, planId],
    enabled: enabled && Boolean(planId),
    queryFn: async (): Promise<AssessmentPlanDetail | null> => {
      const data = await fetchAssessmentPlanDetail(planId!, accessToken!, user);
      return data.plan ?? null;
    },
  });
}

interface AssessmentFacilitiesParams {
  planId: string | undefined;
  filters: AssessmentFacilityFilterQuery;
  searchText?: string;
  pageOffset: number;
  pageSize: number;
}

/** A page of the plan's facilities; the previous page stays on screen while the next one loads. */
export function useAssessmentFacilities({ planId, filters, searchText, pageOffset, pageSize }: AssessmentFacilitiesParams) {
  const { accessToken, user, enabled } = useSession();

  return useQuery({
    queryKey: [ASSESSMENT_FACILITIES_QUERY_KEY, planId, filters, searchText, pageOffset, pageSize],
    enabled: enabled && Boolean(planId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<AssessmentFacilityPage> => {
      const data = await searchAssessmentFacilities(
        { planId: planId!, filters, ...(searchText ? { searchText } : {}) },
        { offset: pageOffset, limit: pageSize },
        accessToken!,
        user,
      );
      const facilities = (data.facilities ?? []).map(toAssessmentFacility);
      return { facilities, totalCount: data.pagination?.total ?? facilities.length };
    },
  });
}

function toMasterOptions(rows: unknown[] | undefined): FacilityMasterOption[] {
  return ((rows ?? []) as Array<Partial<FacilityMasterOption>>)
    .filter((row): row is FacilityMasterOption => Boolean(row?.code))
    .map((row) => ({ code: row.code, name: row.name ?? row.code, facilityCategory: row.facilityCategory }));
}

/** MDMS `facility.FacilityCategory` and `facility.FacilityType`, for the filters. */
export function useFacilityMasters() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-facility-masters", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(
        stateTenantId,
        "facility",
        ["FacilityCategory", "FacilityType"],
        accessToken!,
        user,
      );
      return { categories: toMasterOptions(masters.FacilityCategory), types: toMasterOptions(masters.FacilityType) };
    },
  });
}

/** How a bulk decision went: how many facilities changed, and how many it couldn't change. */
export interface BulkDecisionResult {
  updatedCount: number;
  failedCount: number;
}

/** Applies one decision to the ticked facilities, then refreshes the list and the counts. */
export function useBulkFacilityDecision() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([ASSESSMENT_FACILITIES_QUERY_KEY, ASSESSMENT_PLAN_DETAIL_QUERY_KEY]);

  return useMutation({
    mutationFn: async ({ planId, decisions }: { planId: string; decisions: FacilityDecision[] }) => {
      const data = await bulkUpdateFacilityDecisions(planId, decisions, accessToken!, user);
      const result: BulkDecisionResult = {
        updatedCount: data.success?.length ?? 0,
        failedCount: data.errors?.length ?? 0,
      };
      return result;
    },
    onSuccess: () => invalidate(),
  });
}

/** One facility of an assessment plan and its submitted forms; `null` if none has that id. */
export function useAssessmentFacilityDetail(planFacilityId: string | undefined) {
  const { accessToken, user, enabled } = useSession();

  return useQuery({
    queryKey: [ASSESSMENT_FACILITY_DETAIL_QUERY_KEY, planFacilityId],
    enabled: enabled && Boolean(planFacilityId),
    queryFn: async (): Promise<{ facility: AssessmentFacilityDetail; submissions: AssessmentSubmission[] } | null> => {
      const data = await fetchAssessmentFacilityDetail(planFacilityId!, accessToken!, user);
      return data.facility
        ? { facility: toAssessmentFacilityDetail(data.facility), submissions: data.facility.submissions ?? [] }
        : null;
    },
  });
}

/** MDMS `assessment.AssessmentMobileFormSchema`: the forms' pages and questions, by `formType`. */
export function useAssessmentFormSchemas() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-assessment-form-schemas", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(stateTenantId, "assessment", ["AssessmentMobileFormSchema"], accessToken!, user);
      return ((masters.AssessmentMobileFormSchema ?? []) as AssessmentFormSchema[]).filter((schema) =>
        Boolean(schema?.formType),
      );
    },
  });
}

/** Applies a decision to one facility, then refreshes it, the plan's list and the plan's counts. */
export function useFacilityDecision() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([
    ASSESSMENT_FACILITY_DETAIL_QUERY_KEY,
    ASSESSMENT_FACILITIES_QUERY_KEY,
    ASSESSMENT_PLAN_DETAIL_QUERY_KEY,
  ]);

  return useMutation({
    mutationFn: (decision: FacilityDecision) => updateFacilityDecision(decision, accessToken!, user),
    onSuccess: () => invalidate(),
  });
}

/** Closes the plan; its project's plan list shows the new status. */
export function useCompleteAssessmentPlan() {
  const { accessToken, user } = useSession();
  const invalidate = useInvalidate([ASSESSMENT_PLAN_DETAIL_QUERY_KEY, ASSESSMENT_PLAN_RECORD_QUERY_KEY, "pm-project-plans"]);

  return useMutation({
    mutationFn: (plan: AssessmentPlanDetail) =>
      markAssessmentPlanComplete(plan.id, plan.tenantId ?? tenantId(), accessToken!, user),
    onSuccess: () => invalidate(),
  });
}

/** Downloads the plan's facilities, narrowed by the list's filters, and saves the file. */
export function useExportAssessmentFacilities() {
  const { accessToken, user } = useSession();

  return useMutation({
    mutationFn: async ({ planId, filters }: { planId: string; filters: AssessmentFacilityFilterQuery }) => {
      const response = await exportAssessmentPlanFacilities({ planId, filters }, accessToken!, user);
      saveFile(response.data, fileNameFromDisposition(response.headers["content-disposition"], "download.xlsx"));
    },
  });
}
