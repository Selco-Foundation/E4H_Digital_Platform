import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchMdmsMasters: vi.fn(),
  saveFile: vi.fn(),
}));
vi.mock("../services/plan", () => ({ searchFieldPlans: vi.fn() }));
vi.mock("../services/field-plan", () => ({
  createFieldPlan: vi.fn(),
  updateFieldPlan: vi.fn(),
  searchFieldPlanSystemTypeCapacities: vi.fn(),
  searchFieldPlanTemplates: vi.fn(),
  searchIccTemplates: vi.fn(),
}));
vi.mock("../services/filestore", () => ({ downloadFilestoreFile: vi.fn() }));
vi.mock("../services/ingestion", () => ({
  downloadFieldPlanFacilityTemplate: vi.fn(),
  validateFieldPlanFacilityData: vi.fn(),
  uploadFieldPlanFacilityData: vi.fn(),
  uploadIccReports: vi.fn(),
  updateIccReports: vi.fn(),
}));
vi.mock("../services/vendor", () => ({ searchOrganisations: vi.fn(), searchOrganisationUsers: vi.fn() }));
vi.mock("../services/activity", () => ({
  searchActivityAssignments: vi.fn(),
  createActivityAssignments: vi.fn(),
  updateActivityAssignments: vi.fn(),
  deleteActivityAssignments: vi.fn(),
}));

import { fetchMdmsMasters, PROJECT_MANAGER_ROLE, saveFile, useAuthStore } from "@/shared";
import {
  createActivityAssignments,
  deleteActivityAssignments,
  updateActivityAssignments,
} from "../services/activity";
import { createFieldPlan, searchIccTemplates, updateFieldPlan } from "../services/field-plan";
import { downloadFilestoreFile } from "../services/filestore";
import {
  updateIccReports,
  uploadFieldPlanFacilityData,
  uploadIccReports,
  validateFieldPlanFacilityData,
} from "../services/ingestion";
import { searchFieldPlans } from "../services/plan";
import { searchOrganisations, searchOrganisationUsers } from "../services/vendor";
import type { IccRow } from "../types/field-plan";
import {
  MissingIccTemplateError,
  useActivityMasters,
  useAssignableUsers,
  useDownloadIccTemplate,
  useFieldPlanRecord,
  useSaveActivityAssignments,
  useSaveFieldPlan,
  useUploadFieldPlanFacilityData,
  useUploadIccTemplate,
} from "./use-field-plan-wizard";
import { FacilityTemplateError } from "./use-project-wizard";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const fileResponse = (headers: Record<string, string>, body = "file") => ({ data: new Blob([body]), headers }) as never;

const row: IccRow = {
  key: "k",
  systemTypeCode: "SPV",
  systemTypeName: "Standalone SPV",
  capacity: "3",
  isRectification: false,
};

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token",
    employeeTenantId: "in.ka",
    user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useFieldPlanRecord", () => {
  it("returns the plan whole, or null when none has the id", async () => {
    vi.mocked(searchFieldPlans).mockResolvedValue({ FieldPlans: [{ id: "fp1", name: "FP-1" }] });

    const { result } = renderHook(() => useFieldPlanRecord("fp1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: "fp1", name: "FP-1" });
    expect(searchFieldPlans).toHaveBeenCalledWith({ tenantId: "in", ids: ["fp1"] }, { limit: 1, offset: 0 }, "token", expect.anything());
  });

  it("waits for an id", () => {
    renderHook(() => useFieldPlanRecord(undefined), { wrapper });
    expect(searchFieldPlans).not.toHaveBeenCalled();
  });
});

describe("useActivityMasters", () => {
  it("maps the activities with their roles", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      Activities: [{ code: "INS", name: "Installation", roles: [{ code: "SUP", name: "Supervisor" }] }, { name: "no code" }],
    });

    const { result } = renderHook(() => useActivityMasters(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual([
      { code: "INS", name: "Installation", roles: [{ code: "SUP", name: "Supervisor" }] },
    ]);
  });
});

describe("useSaveFieldPlan", () => {
  it("creates or updates by the request's operation and resolves to the saved plan", async () => {
    vi.mocked(createFieldPlan).mockResolvedValue({ FieldPlans: [{ id: "fp1" }] });
    vi.mocked(updateFieldPlan).mockResolvedValue({ FieldPlans: [{ id: "fp1", status: "SCHEDULED" }] });
    const { result } = renderHook(() => useSaveFieldPlan(), { wrapper });

    await act(async () => {
      expect(await result.current.mutateAsync({ FieldPlans: [{}], apiOperation: "CREATE" })).toEqual({ id: "fp1" });
      await result.current.mutateAsync({ FieldPlans: [{}], apiOperation: "UPDATE" });
    });

    expect(createFieldPlan).toHaveBeenCalledTimes(1);
    expect(updateFieldPlan).toHaveBeenCalledTimes(1);
  });

  it("rejects when the backend returns no plan", async () => {
    vi.mocked(createFieldPlan).mockResolvedValue({ FieldPlans: [] });
    const { result } = renderHook(() => useSaveFieldPlan(), { wrapper });

    await expect(result.current.mutateAsync({ FieldPlans: [{}], apiOperation: "CREATE" })).rejects.toThrow();
  });
});

describe("useUploadFieldPlanFacilityData", () => {
  const file = new File(["rows"], "facilities.xlsx");

  it("adds the facilities only once every row passes", async () => {
    vi.mocked(validateFieldPlanFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "0" }));
    vi.mocked(uploadFieldPlanFacilityData).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="done.xlsx"' }),
    );
    const { result } = renderHook(() => useUploadFieldPlanFacilityData(), { wrapper });

    let uploaded;
    await act(async () => {
      uploaded = await result.current.mutateAsync({ file, fieldPlanId: "fp1" });
    });

    expect(uploadFieldPlanFacilityData).toHaveBeenCalledWith(expect.any(Blob), "fp1", "token", expect.anything());
    expect(uploaded).toMatchObject({ name: "done.xlsx", errorCount: 0 });
  });

  it("returns the marked file when rows fail, without adding anything", async () => {
    vi.mocked(validateFieldPlanFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "2" }));
    const { result } = renderHook(() => useUploadFieldPlanFacilityData(), { wrapper });

    let checked;
    await act(async () => {
      checked = await result.current.mutateAsync({ file, fieldPlanId: "fp1" });
    });

    expect(checked).toMatchObject({ errorCount: 2 });
    expect(uploadFieldPlanFacilityData).not.toHaveBeenCalled();
  });

  it("rejects a file that isn't the template with the service's message", async () => {
    vi.mocked(validateFieldPlanFacilityData).mockRejectedValue({
      response: { status: 400, data: new Blob([JSON.stringify({ Errors: [{ message: "Wrong sheet" }] })]) },
    });
    const { result } = renderHook(() => useUploadFieldPlanFacilityData(), { wrapper });

    const failure = result.current.mutateAsync({ file, fieldPlanId: "fp1" });
    await expect(failure).rejects.toBeInstanceOf(FacilityTemplateError);
    await expect(failure).rejects.toThrow("Wrong sheet");
  });
});

describe("useDownloadIccTemplate", () => {
  it("saves the blank template of the row's system", async () => {
    vi.mocked(searchIccTemplates).mockResolvedValue({
      iccTemplates: [{ fileStoreId: "f3", systemType: "SPV", totalSystemCapacity: "3" }],
    });
    const blob = new Blob(["icc"]);
    vi.mocked(downloadFilestoreFile).mockResolvedValue(blob);
    const { result } = renderHook(() => useDownloadIccTemplate(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ row, fileName: "icc.xlsx" });
    });

    expect(searchIccTemplates).toHaveBeenCalledWith("SPV", "token", expect.anything());
    expect(downloadFilestoreFile).toHaveBeenCalledWith("f3", "in");
    expect(saveFile).toHaveBeenCalledWith(blob, "icc.xlsx");
  });

  it("rejects when the system has no template", async () => {
    vi.mocked(searchIccTemplates).mockResolvedValue({ iccTemplates: [] });
    const { result } = renderHook(() => useDownloadIccTemplate(), { wrapper });

    await expect(result.current.mutateAsync({ row, fileName: "icc.xlsx" })).rejects.toBeInstanceOf(MissingIccTemplateError);
  });
});

describe("useUploadIccTemplate", () => {
  const file = new File(["icc"], "icc.xlsx");

  it("stores a new template, or replaces the saved one", async () => {
    vi.mocked(uploadIccReports).mockResolvedValue(fileResponse({}));
    vi.mocked(updateIccReports).mockResolvedValue(fileResponse({}));
    const { result } = renderHook(() => useUploadIccTemplate(), { wrapper });

    await act(async () => {
      expect(await result.current.mutateAsync({ row, file, fieldPlanId: "fp1" })).toEqual({});
      await result.current.mutateAsync({ row: { ...row, template: { id: "t1" } }, file, fieldPlanId: "fp1" });
    });

    expect(uploadIccReports).toHaveBeenCalledWith(
      [expect.objectContaining({ id: "", systemType: "SPV", fieldPlanId: "fp1" })],
      [file],
      "token",
      expect.anything(),
    );
    expect(updateIccReports).toHaveBeenCalledWith([expect.objectContaining({ id: "t1" })], [file], "token", expect.anything());
  });

  it("returns the marked file when the template fails its checks", async () => {
    vi.mocked(uploadIccReports).mockResolvedValue(
      fileResponse({ "x-error-count": "3", "content-disposition": 'attachment; filename="errors.xlsx"' }),
    );
    const { result } = renderHook(() => useUploadIccTemplate(), { wrapper });

    let outcome;
    await act(async () => {
      outcome = await result.current.mutateAsync({ row, file, fieldPlanId: "fp1" });
    });

    expect(outcome).toEqual({ errorFile: expect.objectContaining({ name: "errors.xlsx", errorCount: 3 }) });
  });

  it("rejects with the service's message when it refuses the request", async () => {
    vi.mocked(uploadIccReports).mockRejectedValue({
      response: { status: 400, data: new Blob([JSON.stringify({ detail: "Wrong system type" })]) },
    });
    const { result } = renderHook(() => useUploadIccTemplate(), { wrapper });

    await expect(result.current.mutateAsync({ row, file, fieldPlanId: "fp1" })).rejects.toThrow("Wrong system type");
  });
});

describe("useAssignableUsers", () => {
  it("loads every organisation's users", async () => {
    vi.mocked(searchOrganisations).mockResolvedValue({ organisations: [{ id: "o1", name: "Vendor" }] });
    vi.mocked(searchOrganisationUsers).mockResolvedValue({
      OrgUsers: [{ organizationId: "o1", user: { uuid: "u2", name: "Ravi", emailId: "r@x", roles: [{ code: "TECH" }] } }],
    });

    const { result } = renderHook(() => useAssignableUsers(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchOrganisationUsers).toHaveBeenCalledWith({ tenantId: "in", organizationIds: ["o1"] }, "token", expect.anything());
    expect(result.current.data?.users).toEqual([
      { uuid: "u2", name: "Ravi", emailId: "r@x", organizationId: "o1", roleCodes: ["TECH"] },
    ]);
  });

  it("asks for no users when there are no organisations", async () => {
    vi.mocked(searchOrganisations).mockResolvedValue({ organisations: [] });

    const { result } = renderHook(() => useAssignableUsers(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchOrganisationUsers).not.toHaveBeenCalled();
  });
});

describe("useSaveActivityAssignments", () => {
  it("sends only the non-empty lists", async () => {
    vi.mocked(createActivityAssignments).mockResolvedValue({});
    vi.mocked(deleteActivityAssignments).mockResolvedValue({});
    const { result } = renderHook(() => useSaveActivityAssignments(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync({ create: [{ assignedTo: "u2" }], update: [], remove: [{ id: "a1" }] });
    });

    expect(createActivityAssignments).toHaveBeenCalledWith([{ assignedTo: "u2" }], "token", expect.anything());
    expect(updateActivityAssignments).not.toHaveBeenCalled();
    expect(deleteActivityAssignments).toHaveBeenCalledWith([{ id: "a1" }], "token", expect.anything());
  });
});
