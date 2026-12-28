import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  saveFile: vi.fn(),
  fetchMdmsMasters: vi.fn(),
}));
vi.mock("../services/assessment-plan", () => ({
  fetchAssessmentPlanDetail: vi.fn(),
  markAssessmentPlanComplete: vi.fn(),
}));
vi.mock("../services/assessment-facility", () => ({
  searchAssessmentFacilities: vi.fn(),
  bulkUpdateFacilityDecisions: vi.fn(),
  fetchAssessmentFacilityDetail: vi.fn(),
  updateFacilityDecision: vi.fn(),
}));
vi.mock("../services/ingestion", () => ({ exportAssessmentPlanFacilities: vi.fn() }));

import { fetchMdmsMasters, PROJECT_MANAGER_ROLE, saveFile, useAuthStore } from "@/shared";
import {
  bulkUpdateFacilityDecisions,
  fetchAssessmentFacilityDetail,
  searchAssessmentFacilities,
  updateFacilityDecision,
} from "../services/assessment-facility";
import { fetchAssessmentPlanDetail, markAssessmentPlanComplete } from "../services/assessment-plan";
import { exportAssessmentPlanFacilities } from "../services/ingestion";
import {
  useAssessmentFacilities,
  useAssessmentFacilityDetail,
  useAssessmentFormSchemas,
  useAssessmentPlanDetail,
  useBulkFacilityDecision,
  useCompleteAssessmentPlan,
  useExportAssessmentFacilities,
  useFacilityDecision,
  useFacilityMasters,
} from "./use-assessment-details";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token", user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useAssessmentPlanDetail", () => {
  it("reads the plan, or null when the response has none", async () => {
    vi.mocked(fetchAssessmentPlanDetail).mockResolvedValueOnce({ plan: { id: "ap1", name: "AP-1" } });
    const { result } = renderHook(() => useAssessmentPlanDetail("ap1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: "ap1", name: "AP-1" });
    expect(fetchAssessmentPlanDetail).toHaveBeenCalledWith("ap1", "token", expect.anything());

    vi.mocked(fetchAssessmentPlanDetail).mockResolvedValueOnce({});
    const { result: missing } = renderHook(() => useAssessmentPlanDetail("ap2"), { wrapper });
    await waitFor(() => expect(missing.current.isSuccess).toBe(true));
    expect(missing.current.data).toBeNull();
  });

  it("waits for a plan id", () => {
    renderHook(() => useAssessmentPlanDetail(undefined), { wrapper });
    expect(fetchAssessmentPlanDetail).not.toHaveBeenCalled();
  });
});

describe("useAssessmentFacilities", () => {
  it("searches a page with the filters and name, and maps the rows", async () => {
    vi.mocked(searchAssessmentFacilities).mockResolvedValue({
      facilities: [{ planFacilityId: "pf1", facilityName: "PHC Arrah", phoneStatus: "QUALIFIED" }],
      pagination: { total: 31 },
    });
    const { result } = renderHook(
      () =>
        useAssessmentFacilities({
          planId: "ap1",
          filters: { districts: ["D1"] },
          searchText: "PHC",
          pageOffset: 10,
          pageSize: 10,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAssessmentFacilities).toHaveBeenCalledWith(
      { planId: "ap1", filters: { districts: ["D1"] }, searchText: "PHC" },
      { offset: 10, limit: 10 },
      "token",
      expect.anything(),
    );
    expect(result.current.data?.totalCount).toBe(31);
    expect(result.current.data?.facilities[0]).toMatchObject({
      id: "pf1",
      name: "PHC Arrah",
      remoteStatus: "QUALIFIED",
      onSiteStatus: "NOT_INITIATED",
    });
  });
});

describe("useFacilityMasters", () => {
  it("reads the categories and types, skipping rows without a code", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      FacilityCategory: [{ code: "PRIMARY", name: "Primary" }, { name: "No code" }],
      FacilityType: [{ code: "PHC", facilityCategory: "PRIMARY" }],
    });
    const { result } = renderHook(() => useFacilityMasters(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(
      expect.any(String),
      "facility",
      ["FacilityCategory", "FacilityType"],
      "token",
      expect.anything(),
    );
    expect(result.current.data).toEqual({
      categories: [{ code: "PRIMARY", name: "Primary", facilityCategory: undefined }],
      types: [{ code: "PHC", name: "PHC", facilityCategory: "PRIMARY" }],
    });
  });
});

describe("useBulkFacilityDecision", () => {
  it("counts the facilities changed and those refused", async () => {
    vi.mocked(bulkUpdateFacilityDecisions).mockResolvedValue({
      success: [{ planFacilityId: "pf1" }],
      errors: [{ planFacilityId: "pf2", message: "Not allowed" }],
    });
    const { result } = renderHook(() => useBulkFacilityDecision(), { wrapper });
    const decisions = [
      { planFacilityId: "pf1", assignForField: true },
      { planFacilityId: "pf2", assignForField: true },
    ];

    let outcome;
    await act(async () => {
      outcome = await result.current.mutateAsync({ planId: "ap1", decisions });
    });

    expect(bulkUpdateFacilityDecisions).toHaveBeenCalledWith("ap1", decisions, "token", expect.anything());
    expect(outcome).toEqual({ updatedCount: 1, failedCount: 1 });
  });
});

describe("useCompleteAssessmentPlan", () => {
  it("closes the plan in its own tenant", async () => {
    vi.mocked(markAssessmentPlanComplete).mockResolvedValue({ plan: { id: "ap1", status: "CLOSED" } });
    const { result } = renderHook(() => useCompleteAssessmentPlan(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ id: "ap1", tenantId: "in.bihar" });
    });

    expect(markAssessmentPlanComplete).toHaveBeenCalledWith("ap1", "in.bihar", "token", expect.anything());
  });
});

describe("useExportAssessmentFacilities", () => {
  it("downloads with the filters and saves the file under its own name", async () => {
    const data = new Blob(["xlsx"]);
    vi.mocked(exportAssessmentPlanFacilities).mockResolvedValue({
      data,
      headers: { "content-disposition": 'attachment; filename="AP-1.xlsx"' },
    } as never);
    const { result } = renderHook(() => useExportAssessmentFacilities(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ planId: "ap1", filters: { overallStatuses: ["ELIGIBLE"] } });
    });

    expect(exportAssessmentPlanFacilities).toHaveBeenCalledWith(
      { planId: "ap1", filters: { overallStatuses: ["ELIGIBLE"] } },
      "token",
      expect.anything(),
    );
    expect(saveFile).toHaveBeenCalledWith(data, "AP-1.xlsx");
  });
});

describe("useAssessmentFacilityDetail", () => {
  it("maps the facility and keeps its submissions, or gives null when there is none", async () => {
    const submissions = [{ id: "s1", assessmentPhase: "PHONE" }];
    vi.mocked(fetchAssessmentFacilityDetail).mockResolvedValueOnce({
      facility: { planFacilityId: "pf1", facilityName: "PHC Arrah", remarks: "Grid is unreliable", submissions },
    });
    const { result } = renderHook(() => useAssessmentFacilityDetail("pf1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchAssessmentFacilityDetail).toHaveBeenCalledWith("pf1", "token", expect.anything());
    expect(result.current.data).toEqual({
      facility: expect.objectContaining({
        id: "pf1",
        name: "PHC Arrah",
        remoteStatus: "NOT_INITIATED",
        decisionReason: "Grid is unreliable",
      }),
      submissions,
    });

    vi.mocked(fetchAssessmentFacilityDetail).mockResolvedValueOnce({});
    const { result: missing } = renderHook(() => useAssessmentFacilityDetail("pf2"), { wrapper });
    await waitFor(() => expect(missing.current.isSuccess).toBe(true));
    expect(missing.current.data).toBeNull();
  });
});

describe("useAssessmentFormSchemas", () => {
  it("reads the assessment form schemas, skipping rows without a form type", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      AssessmentMobileFormSchema: [{ formType: "PHONE_FORM", pages: [] }, { pages: [] }],
    });
    const { result } = renderHook(() => useAssessmentFormSchemas(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith(
      expect.any(String),
      "assessment",
      ["AssessmentMobileFormSchema"],
      "token",
      expect.anything(),
    );
    expect(result.current.data).toEqual([{ formType: "PHONE_FORM", pages: [] }]);
  });
});

describe("useFacilityDecision", () => {
  it("sends the one decision", async () => {
    vi.mocked(updateFacilityDecision).mockResolvedValue({ facility: { planFacilityId: "pf1" } });
    const { result } = renderHook(() => useFacilityDecision(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ planFacilityId: "pf1", assignForField: true });
    });

    expect(updateFacilityDecision).toHaveBeenCalledWith(
      { planFacilityId: "pf1", assignForField: true },
      "token",
      expect.anything(),
    );
  });
});
