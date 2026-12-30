import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchMdmsMasters: vi.fn(),
  fetchBoundaryRelations: vi.fn(),
  saveFile: vi.fn(),
}));
vi.mock("../services/project", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/project")>()),
  searchProjects: vi.fn(),
  createProject: vi.fn(),
  updateProject: vi.fn(),
  updateProjectWorkflow: vi.fn(),
}));
vi.mock("../services/ingestion", () => ({
  downloadProjectFacilityTemplate: vi.fn(),
  validateProjectFacilityData: vi.fn(),
  uploadProjectFacilityData: vi.fn(),
}));

import {
  fetchBoundaryRelations,
  fetchMdmsMasters,
  PROJECT_MANAGER_ROLE,
  saveFile,
  useAuthStore,
  useJurisdictionStore,
} from "@/shared";
import { downloadProjectFacilityTemplate, uploadProjectFacilityData, validateProjectFacilityData } from "../services/ingestion";
import { createProject, searchProjects, updateProject, updateProjectWorkflow } from "../services/project";
import {
  FacilityTemplateError,
  useDownloadFacilityTemplate,
  usePmJurisdictionScope,
  useProjectRecord,
  useProjectTypes,
  useSaveProject,
  useScheduleProject,
  useUploadFacilityData,
  useWizardBoundaries,
} from "./use-project-wizard";

const initialAuth = useAuthStore.getState();
const initialJurisdiction = useJurisdictionStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const fileResponse = (headers: Record<string, string>, body = "file") => ({
  data: new Blob([body]),
  headers,
}) as never;

beforeEach(() => {
  useAuthStore.setState({
    accessToken: "token",
    employeeTenantId: "in.ka",
    user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  useJurisdictionStore.setState(initialJurisdiction, true);
  vi.clearAllMocks();
});

describe("useProjectRecord", () => {
  it("returns the project whole, with its status beside it", async () => {
    const project = { id: "p1", name: "PRJ", additionalDetails: { hlsCount: 2 } };
    vi.mocked(searchProjects).mockResolvedValue({ Project: [{ project, status: "SCHEDULED" }] });

    const { result } = renderHook(() => useProjectRecord("p1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchProjects).toHaveBeenCalledWith({ Project: { id: ["p1"] } }, expect.objectContaining({ limit: 1 }), "token", expect.anything());
    expect(result.current.data).toEqual({ project, status: "SCHEDULED" });
  });

  it("doesn't search before there is a project", () => {
    renderHook(() => useProjectRecord(undefined), { wrapper });
    expect(searchProjects).not.toHaveBeenCalled();
  });
});

describe("useProjectTypes", () => {
  it("offers the MDMS project types by name, which is what a project stores", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ ProjectType: [{ name: "Solar" }, { code: "X" }, { name: "Wind" }] });

    const { result } = renderHook(() => useProjectTypes(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("in", "common-masters", ["ProjectType"], "token", expect.anything());
    expect(result.current.data).toEqual([
      { code: "Solar", name: "Solar" },
      { code: "Wind", name: "Wind" },
    ]);
  });
});

const withGrants = (...jurisdictions: Array<{ boundary: string; roles?: Array<{ code: string }> }>) =>
  useJurisdictionStore.setState({ hrmsUser: { jurisdictions } });

describe("useWizardBoundaries", () => {
  it("asks for the places under the user's Project Manager grants only", async () => {
    withGrants(
      { boundary: "PATNA", roles: [{ code: PROJECT_MANAGER_ROLE }] },
      { boundary: "GAYA_B1" },
      { boundary: "NALANDA", roles: [{ code: "FACILITY_ADMIN" }] },
    );
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ states: [] });

    const { result } = renderHook(() => useWizardBoundaries(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledWith(["PATNA", "GAYA_B1"], "token", expect.anything());
  });

  it("asks for every place when no grant applies to the Project Manager role", async () => {
    withGrants({ boundary: "NALANDA", roles: [{ code: "FACILITY_ADMIN" }] });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ states: [] });

    const { result } = renderHook(() => useWizardBoundaries(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledWith([], "token", expect.anything());
  });

  it("asks for every place when the user's jurisdictions aren't known", async () => {
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ states: [] });

    const { result } = renderHook(() => useWizardBoundaries(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchBoundaryRelations).toHaveBeenCalledWith([], "token", expect.anything());
  });
});

describe("usePmJurisdictionScope", () => {
  it("gives the places under the user's Project Manager grants", async () => {
    const areas = { districts: [{ code: "PATNA", parentCode: "BR" }] };
    withGrants({ boundary: "PATNA", roles: [{ code: PROJECT_MANAGER_ROLE }] });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue(areas);

    const { result } = renderHook(() => usePmJurisdictionScope(), { wrapper });

    expect(result.current).toEqual({ areas: null, isLoading: true });
    await waitFor(() => expect(result.current).toEqual({ areas, isLoading: false }));
  });

  it("narrows nothing when no grant applies to the Project Manager role", () => {
    withGrants({ boundary: "NALANDA", roles: [{ code: "FACILITY_ADMIN" }] });
    vi.mocked(fetchBoundaryRelations).mockResolvedValue({ states: [] });

    const { result } = renderHook(() => usePmJurisdictionScope(), { wrapper });

    expect(result.current).toEqual({ areas: null, isLoading: false });
  });

  it("narrows nothing when the areas can't be read", async () => {
    withGrants({ boundary: "PATNA" });
    vi.mocked(fetchBoundaryRelations).mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => usePmJurisdictionScope(), { wrapper });

    await waitFor(() => expect(result.current).toEqual({ areas: null, isLoading: false }));
    expect(fetchBoundaryRelations).toHaveBeenCalled();
  });
});

describe("useSaveProject", () => {
  it("creates or updates by the request's operation and resolves to the saved project", async () => {
    vi.mocked(createProject).mockResolvedValue({ Project: [{ id: "new" }] });
    vi.mocked(updateProject).mockResolvedValue({ Project: [{ id: "p1" }] });
    const { result } = renderHook(() => useSaveProject(), { wrapper });

    await expect(result.current.mutateAsync({ Projects: [{}], apiOperation: "CREATE" })).resolves.toEqual({ id: "new" });
    await expect(result.current.mutateAsync({ Projects: [{}], apiOperation: "UPDATE" })).resolves.toEqual({ id: "p1" });
    expect(createProject).toHaveBeenCalledTimes(1);
    expect(updateProject).toHaveBeenCalledTimes(1);
  });

  it("fails when the backend answers without a project", async () => {
    vi.mocked(createProject).mockResolvedValue({ Project: [] });
    const { result } = renderHook(() => useSaveProject(), { wrapper });

    await expect(result.current.mutateAsync({ Projects: [{}], apiOperation: "CREATE" })).rejects.toThrow();
  });
});

describe("useScheduleProject", () => {
  it("sends the SCHEDULED action", async () => {
    vi.mocked(updateProjectWorkflow).mockResolvedValue({});
    const { result } = renderHook(() => useScheduleProject(), { wrapper });

    await act(() => result.current.mutateAsync("p1"));

    expect(updateProjectWorkflow).toHaveBeenCalledWith(
      { projectId: "p1", workflow: { action: "SCHEDULED", comment: "Schedule Project" } },
      "token",
      expect.anything(),
    );
  });
});

describe("useDownloadFacilityTemplate", () => {
  it("saves the template under the name the service gives it", async () => {
    vi.mocked(downloadProjectFacilityTemplate).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="PRJ_facilities.xlsx"' }),
    );
    const { result } = renderHook(() => useDownloadFacilityTemplate(), { wrapper });

    await act(() =>
      result.current.mutateAsync({ projectId: "p1", geography: { state: { code: "BR" } }, nameOf: (code) => code }),
    );

    expect(downloadProjectFacilityTemplate).toHaveBeenCalledWith(
      expect.objectContaining({ project_id: "p1" }),
      "token",
      expect.anything(),
    );
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "PRJ_facilities.xlsx");
  });
});

describe("useUploadFacilityData", () => {
  const file = new File(["rows"], "filled.xlsx");

  it("checks the file, then creates the facilities from the checked file", async () => {
    const checked = fileResponse({ "x-error-count": "0" }, "checked");
    vi.mocked(validateProjectFacilityData).mockResolvedValue(checked);
    vi.mocked(uploadProjectFacilityData).mockResolvedValue(
      fileResponse({ "content-disposition": 'filename="done.xlsx"' }, "done"),
    );
    const { result } = renderHook(() => useUploadFacilityData(), { wrapper });

    const uploaded = await result.current.mutateAsync({ file, projectId: "p1" });

    expect(validateProjectFacilityData).toHaveBeenCalledWith(file, "p1", "token", expect.anything());
    expect(uploadProjectFacilityData).toHaveBeenCalledWith(
      (checked as unknown as { data: Blob }).data,
      "p1",
      "token",
      expect.anything(),
    );
    expect(uploaded).toMatchObject({ name: "done.xlsx", errorCount: 0 });
  });

  it("stops at the check when rows failed, returning the marked file", async () => {
    vi.mocked(validateProjectFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "3" }));
    const { result } = renderHook(() => useUploadFacilityData(), { wrapper });

    const checked = await result.current.mutateAsync({ file, projectId: "p1" });

    expect(uploadProjectFacilityData).not.toHaveBeenCalled();
    expect(checked).toMatchObject({ name: "filled.xlsx", errorCount: 3 });
  });

  it("rejects a file that isn't the template with the service's reason", async () => {
    const body = new Blob([JSON.stringify({ Errors: [{ message: "Sheet Facilities is missing" }] })]);
    vi.mocked(validateProjectFacilityData).mockRejectedValue({ response: { status: 400, data: body } });
    const { result } = renderHook(() => useUploadFacilityData(), { wrapper });

    const failure = result.current.mutateAsync({ file, projectId: "p1" });

    await expect(failure).rejects.toBeInstanceOf(FacilityTemplateError);
    await expect(failure).rejects.toThrow("Sheet Facilities is missing");
  });
});
