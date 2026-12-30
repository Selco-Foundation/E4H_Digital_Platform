import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  saveFile: vi.fn(),
}));
vi.mock("../services/plan", () => ({ searchAssessmentPlans: vi.fn() }));
vi.mock("../services/assessment-plan", () => ({ createAssessmentPlan: vi.fn(), updateAssessmentPlan: vi.fn() }));
vi.mock("../services/ingestion", () => ({
  downloadAssessmentFacilityTemplate: vi.fn(),
  validateAssessmentFacilityData: vi.fn(),
  applyAssessmentFacilityData: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, saveFile, useAuthStore } from "@/shared";
import { createAssessmentPlan, updateAssessmentPlan } from "../services/assessment-plan";
import {
  applyAssessmentFacilityData,
  downloadAssessmentFacilityTemplate,
  validateAssessmentFacilityData,
} from "../services/ingestion";
import { searchAssessmentPlans } from "../services/plan";
import {
  useAssessmentPlanRecord,
  useDownloadAssessmentTemplate,
  useSaveAssessmentPlan,
  useUploadAssessmentFacilityData,
} from "./use-assessment-plan-wizard";
import { FacilityTemplateError } from "./use-project-wizard";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const fileResponse = (headers: Record<string, string>, body = "file") => ({ data: new Blob([body]), headers }) as never;

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token", user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useAssessmentPlanRecord", () => {
  it("returns the plan whole, or null when none has the id", async () => {
    vi.mocked(searchAssessmentPlans).mockResolvedValue({ plans: [{ id: "ap1", name: "AP-1" }] });

    const { result } = renderHook(() => useAssessmentPlanRecord("ap1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: "ap1", name: "AP-1" });
    expect(searchAssessmentPlans).toHaveBeenCalledWith(
      { tenantId: "in", ids: ["ap1"] },
      { limit: 1, offset: 0 },
      "token",
      expect.anything(),
    );
  });

  it("waits for an id", () => {
    renderHook(() => useAssessmentPlanRecord(undefined), { wrapper });
    expect(searchAssessmentPlans).not.toHaveBeenCalled();
  });
});

describe("useSaveAssessmentPlan", () => {
  it("creates a plan without an id and updates one with it, resolving to the saved plan", async () => {
    vi.mocked(createAssessmentPlan).mockResolvedValue({ plan: { id: "ap1" } });
    vi.mocked(updateAssessmentPlan).mockResolvedValue({ plan: { id: "ap1", status: "ACTIVE" } });
    const { result } = renderHook(() => useSaveAssessmentPlan(), { wrapper });

    await act(async () => {
      expect(await result.current.mutateAsync({ plan: { name: "AP-1" } })).toEqual({ id: "ap1" });
      await result.current.mutateAsync({ plan: { id: "ap1" }, assessors: [] });
    });

    expect(createAssessmentPlan).toHaveBeenCalledTimes(1);
    expect(updateAssessmentPlan).toHaveBeenCalledWith({ plan: { id: "ap1" }, assessors: [] }, "token", expect.anything());
  });

  it("rejects when the backend returns no plan", async () => {
    vi.mocked(createAssessmentPlan).mockResolvedValue({});
    const { result } = renderHook(() => useSaveAssessmentPlan(), { wrapper });

    await expect(result.current.mutateAsync({ plan: { name: "AP-1" } })).rejects.toThrow();
  });
});

describe("useDownloadAssessmentTemplate", () => {
  it("saves the template under the name the service gives it", async () => {
    vi.mocked(downloadAssessmentFacilityTemplate).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="include.xlsx"' }),
    );
    const { result } = renderHook(() => useDownloadAssessmentTemplate(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({
        projectId: "p1",
        plan: { id: "ap1", geographyDetails: { state: "BR", districts: [], blocks: [] } },
        projectGeography: { state: { code: "BR" } },
        nameOf: (code) => code,
      });
    });

    expect(downloadAssessmentFacilityTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: "p1", planId: "ap1", tenantId: "in" }),
      "token",
      expect.anything(),
    );
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "include.xlsx");
  });
});

describe("useUploadAssessmentFacilityData", () => {
  const file = new File(["rows"], "facilities.xlsx");

  it("includes the facilities only once every row passes", async () => {
    vi.mocked(validateAssessmentFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "0" }));
    vi.mocked(applyAssessmentFacilityData).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="done.xlsx"' }),
    );
    const { result } = renderHook(() => useUploadAssessmentFacilityData(), { wrapper });

    let uploaded;
    await act(async () => {
      uploaded = await result.current.mutateAsync({ file, planId: "ap1", projectId: "p1" });
    });

    expect(applyAssessmentFacilityData).toHaveBeenCalledWith(expect.any(Blob), "ap1", "p1", "token", expect.anything());
    expect(uploaded).toMatchObject({ name: "done.xlsx", errorCount: 0 });
  });

  it("returns the marked file when rows fail, without including anything", async () => {
    vi.mocked(validateAssessmentFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "2" }));
    const { result } = renderHook(() => useUploadAssessmentFacilityData(), { wrapper });

    let uploaded;
    await act(async () => {
      uploaded = await result.current.mutateAsync({ file, planId: "ap1", projectId: "p1" });
    });

    expect(uploaded).toMatchObject({ errorCount: 2 });
    expect(applyAssessmentFacilityData).not.toHaveBeenCalled();
  });

  it("rejects a file that isn't the template with the service's message", async () => {
    vi.mocked(validateAssessmentFacilityData).mockRejectedValue({
      response: { status: 400, data: new Blob([JSON.stringify({ detail: "Include in Assessment Plan column not found" })]) },
    });
    const { result } = renderHook(() => useUploadAssessmentFacilityData(), { wrapper });

    const error = await result.current.mutateAsync({ file, planId: "ap1", projectId: "p1" }).catch((caught) => caught);

    expect(error).toBeInstanceOf(FacilityTemplateError);
    expect(error.message).toBe("Include in Assessment Plan column not found");
  });
});
