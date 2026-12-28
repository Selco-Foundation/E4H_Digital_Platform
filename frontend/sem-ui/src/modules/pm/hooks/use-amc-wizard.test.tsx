import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  saveFile: vi.fn(),
}));
vi.mock("../services/plan", () => ({ searchAmcPlans: vi.fn() }));
vi.mock("../services/amc", () => ({ searchAmcConfigurations: vi.fn() }));
vi.mock("../services/ingestion", () => ({
  downloadAmcFacilityTemplate: vi.fn(),
  validateAmcFacilityData: vi.fn(),
  uploadAmcFacilityData: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, saveFile, useAuthStore } from "@/shared";
import { searchAmcConfigurations } from "../services/amc";
import { downloadAmcFacilityTemplate, uploadAmcFacilityData, validateAmcFacilityData } from "../services/ingestion";
import { searchAmcPlans } from "../services/plan";
import {
  useAmcConfiguration,
  useAmcPlanRecord,
  useDownloadAmcTemplate,
  useUploadAmcFacilityData,
} from "./use-amc-wizard";
import { FacilityTemplateError } from "./use-project-wizard";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const fileResponse = (headers: Record<string, string>) => ({ data: new Blob(["file"]), headers }) as never;

const ingestRequest = {
  projectId: "p1",
  amcPlanId: "amc1",
  userInfoList: [],
  geographyDetails: { state: "KA", districts: ["D1"], blocks: ["B1"] },
};

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token", user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("useAmcPlanRecord", () => {
  it("reads the AMC plan by id, or null when there is none", async () => {
    vi.mocked(searchAmcPlans).mockResolvedValueOnce({ AmcPlans: [{ id: "amc1", name: "AMC-1" }] });
    const { result } = renderHook(() => useAmcPlanRecord("amc1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: "amc1", name: "AMC-1" });
    expect(searchAmcPlans).toHaveBeenCalledWith(
      expect.objectContaining({ ids: ["amc1"] }),
      { limit: 1, offset: 0 },
      "token",
      expect.anything(),
    );

    vi.mocked(searchAmcPlans).mockResolvedValueOnce({});
    const { result: missing } = renderHook(() => useAmcPlanRecord("amc2"), { wrapper });
    await waitFor(() => expect(missing.current.isSuccess).toBe(true));
    expect(missing.current.data).toBeNull();
  });

  it("waits for a plan id", () => {
    renderHook(() => useAmcPlanRecord(undefined), { wrapper });
    expect(searchAmcPlans).not.toHaveBeenCalled();
  });
});

describe("useAmcConfiguration", () => {
  it("reads one configuration of the plan, or null when it has none", async () => {
    vi.mocked(searchAmcConfigurations).mockResolvedValueOnce({ AmcConfigurations: [{ id: "c1" }] });
    const { result } = renderHook(() => useAmcConfiguration("amc1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ id: "c1" });
    expect(searchAmcConfigurations).toHaveBeenCalledWith(
      expect.objectContaining({ amcPlanIds: ["amc1"] }),
      { limit: 1, offset: 0 },
      "token",
      expect.anything(),
    );

    vi.mocked(searchAmcConfigurations).mockResolvedValueOnce({});
    const { result: missing } = renderHook(() => useAmcConfiguration("amc2"), { wrapper });
    await waitFor(() => expect(missing.current.isSuccess).toBe(true));
    expect(missing.current.data).toBeNull();
  });
});

describe("useDownloadAmcTemplate", () => {
  it("downloads the template and saves it under its own name", async () => {
    vi.mocked(downloadAmcFacilityTemplate).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="amc.xlsx"' }),
    );
    const { result } = renderHook(() => useDownloadAmcTemplate(), { wrapper });
    const request = { boundary_data: {}, project_id: "p1", user_info_list: [] };

    await act(async () => {
      await result.current.mutateAsync(request);
    });

    expect(downloadAmcFacilityTemplate).toHaveBeenCalledWith(request, "token", expect.anything());
    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "amc.xlsx");
  });
});

describe("useUploadAmcFacilityData", () => {
  const file = new File(["rows"], "amc.xlsx");

  it("creates the AMC only once every row passes", async () => {
    vi.mocked(validateAmcFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "0" }));
    vi.mocked(uploadAmcFacilityData).mockResolvedValue(
      fileResponse({ "content-disposition": 'attachment; filename="done.xlsx"' }),
    );
    const { result } = renderHook(() => useUploadAmcFacilityData(), { wrapper });

    let uploaded;
    await act(async () => {
      uploaded = await result.current.mutateAsync({ file, request: ingestRequest });
    });

    expect(validateAmcFacilityData).toHaveBeenCalledWith(file, "p1", [], "token", expect.anything());
    expect(uploadAmcFacilityData).toHaveBeenCalledWith(expect.any(Blob), ingestRequest, "token", expect.anything());
    expect(uploaded).toMatchObject({ name: "done.xlsx", errorCount: 0 });
  });

  it("returns the marked file when rows fail, without creating anything", async () => {
    vi.mocked(validateAmcFacilityData).mockResolvedValue(fileResponse({ "x-error-count": "3" }));
    const { result } = renderHook(() => useUploadAmcFacilityData(), { wrapper });

    let checked;
    await act(async () => {
      checked = await result.current.mutateAsync({ file, request: ingestRequest });
    });

    expect(checked).toMatchObject({ errorCount: 3 });
    expect(uploadAmcFacilityData).not.toHaveBeenCalled();
  });

  it("rejects a file the service can't read with its message", async () => {
    vi.mocked(validateAmcFacilityData).mockRejectedValue({
      response: { status: 400, data: new Blob([JSON.stringify({ Errors: [{ message: "Wrong sheet" }] })]) },
    });
    const { result } = renderHook(() => useUploadAmcFacilityData(), { wrapper });

    const failure = result.current.mutateAsync({ file, request: ingestRequest });
    await expect(failure).rejects.toBeInstanceOf(FacilityTemplateError);
    await expect(failure).rejects.toThrow("Wrong sheet");
  });
});
