import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchMdmsMasters: vi.fn(),
  fetchFileUrls: vi.fn(),
  fetchFileHeaders: vi.fn(),
}));
vi.mock("../services/amc", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/amc")>()),
  searchAmcVisits: vi.fn(),
  searchAmcFacilitySummaries: vi.fn(),
}));

import { fetchFileHeaders, fetchFileUrls, fetchMdmsMasters, PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { searchAmcFacilitySummaries, searchAmcVisits } from "../services/amc";
import { useAmcFormConfig, useAmcVisitImages, useAmcVisitReportFile, useAmcVisitView } from "./use-amc-visit-details";

const initialAuth = useAuthStore.getState();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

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

describe("useAmcVisitView", () => {
  it("finds the visit by id and adds its facility's AMC summary", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({
      ScheduledVisits: [{ id: "v1", facility: { id: "f1", facility_name: "PHC Hosur" } }],
    });
    vi.mocked(searchAmcFacilitySummaries).mockResolvedValue({
      FacilitiesAmcSummary: [{ facilityId: "f1", amcNumber: "2", completedAmcNumbers: [1] }],
    });

    const { result } = renderHook(() => useAmcVisitView("v1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAmcVisits).toHaveBeenCalledWith({ tenantId: "in", ids: ["v1"] }, { limit: 1, offset: 0 }, "token", expect.anything());
    expect(searchAmcFacilitySummaries).toHaveBeenCalledWith({ tenantId: "in", facilityIds: ["f1"] }, "token", expect.anything());
    expect(result.current.data?.detail).toMatchObject({ facilityName: "PHC Hosur", amcNumber: "2", completedAmcNumbers: "1" });
  });

  it("still shows the visit when its summary can't be fetched", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({ ScheduledVisits: [{ id: "v1", facility: { id: "f1" } }] });
    vi.mocked(searchAmcFacilitySummaries).mockRejectedValue(new Error("down"));

    const { result } = renderHook(() => useAmcVisitView("v1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.detail.completedAmcNumbers).toBe("-");
  });

  it("is null when no visit has that id", async () => {
    vi.mocked(searchAmcVisits).mockResolvedValue({ ScheduledVisits: [] });

    const { result } = renderHook(() => useAmcVisitView("missing"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(searchAmcFacilitySummaries).not.toHaveBeenCalled();
  });
});

describe("useAmcFormConfig", () => {
  it("reads the first visit report form from MDMS AMC.FormConfig", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({ FormConfig: [{ properties: [{ field: "a", label: "A" }] }, {}] });

    const { result } = renderHook(() => useAmcFormConfig(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("in", "AMC", ["FormConfig"], "token", expect.anything());
    expect(result.current.data).toEqual({ properties: [{ field: "a", label: "A" }] });
  });
});

describe("useAmcVisitImages", () => {
  it("fetches the photos' links once enabled, in the report's order", async () => {
    vi.mocked(fetchFileUrls).mockResolvedValue({
      fileStoreIds: [
        { id: "b", url: "https://files/b" },
        { id: "a", url: "https://files/a" },
      ],
    });

    const { result, rerender } = renderHook(({ open }) => useAmcVisitImages(["a", "b"], open), {
      wrapper,
      initialProps: { open: false },
    });
    expect(fetchFileUrls).not.toHaveBeenCalled();

    rerender({ open: true });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchFileUrls).toHaveBeenCalledWith(["a", "b"], "in.ka", "token", expect.anything());
    expect(result.current.data).toEqual(["https://files/a", "https://files/b"]);
  });
});

describe("useAmcVisitReportFile", () => {
  it("fetches the installation form's link and size", async () => {
    vi.mocked(fetchFileUrls).mockResolvedValue({ fileStoreIds: [{ id: "pdf1", url: "https://files/form.pdf" }] });
    vi.mocked(fetchFileHeaders).mockResolvedValue({
      contentDisposition: null,
      contentType: "application/pdf",
      contentLength: "2048",
    });

    const { result } = renderHook(() => useAmcVisitReportFile("pdf1", true), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({ url: "https://files/form.pdf", size: "2 KB" });
  });

  it("doesn't fetch without a form", () => {
    renderHook(() => useAmcVisitReportFile(undefined, true), { wrapper });

    expect(fetchFileUrls).not.toHaveBeenCalled();
  });
});
