import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../api/activity-facility", () => ({ searchActivityFacilities: vi.fn() }));
vi.mock("../api/asset", () => ({ searchAssets: vi.fn() }));
vi.mock("../api/file-details", () => ({ fetchFileHeaders: vi.fn() }));
vi.mock("../api/filestore", () => ({ fetchFileUrls: vi.fn() }));
vi.mock("../api/mdms", () => ({ fetchMdmsMasters: vi.fn() }));
vi.mock("../config/global-config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../config/global-config")>()),
  tenantId: () => "state",
}));

import { searchActivityFacilities } from "../api/activity-facility";
import { searchAssets } from "../api/asset";
import { fetchFileHeaders } from "../api/file-details";
import { fetchFileUrls } from "../api/filestore";
import { fetchMdmsMasters } from "../api/mdms";
import { useAuthStore } from "../stores/auth-store";
import type { FacilityReviewDetail } from "../types/facility-review";
import { useActivityFacilities, useActivityFacilityDetail } from "./use-activity-facilities";
import { useFacilityAssets } from "./use-facility-assets";
import { useInstallationImageCriteria } from "./use-installation-image-criteria";
import { useSectionDocuments } from "./use-section-documents";

const initialAuth = useAuthStore.getState();
const employee = { uuid: "u1", roles: [] };
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: employee });
  vi.clearAllMocks();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useActivityFacilities", () => {
  it("searches the field plan's installations with every filter and maps them", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({
      facility: [{ activityFacility: { id: "af1", status: "SCHEDULED", activityType: "Installation" } }],
      TotalCount: 12,
    });

    const { result } = renderHook(
      () =>
        useActivityFacilities({
          fieldPlanId: "fp1",
          activityCodes: ["INS"],
          boundaryCodes: ["B1"],
          statuses: ["SCHEDULED"],
          searchText: "PHC",
          pageOffset: 10,
          pageSize: 10,
          enabled: true,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      {
        tenantId: "in",
        fieldPlanIds: ["fp1"],
        activityCodes: ["INS"],
        boundaryCodes: ["B1"],
        statuses: ["SCHEDULED"],
        searchText: "PHC",
      },
      { limit: 10, offset: 10 },
      "token-1",
      employee,
    );
    expect(result.current.data?.totalCount).toBe(12);
    expect(result.current.data?.facilities[0]).toMatchObject({ id: "af1", activityType: "Installation" });
  });

  it("limits the search to the given roles", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({ facility: [] });

    const { result } = renderHook(
      () => useActivityFacilities({ fieldPlanId: "fp1", assignedRoles: ["R"], enabled: true }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(vi.mocked(searchActivityFacilities).mock.calls[0][0]).toEqual({
      tenantId: "in",
      assignedRoles: ["R"],
      fieldPlanIds: ["fp1"],
    });
  });

  it("doesn't search until the field plan is known, or when the module says no", () => {
    renderHook(() => useActivityFacilities({ enabled: true }), { wrapper });
    renderHook(() => useActivityFacilities({ fieldPlanId: "fp1", enabled: false }), { wrapper });

    expect(searchActivityFacilities).not.toHaveBeenCalled();
  });
});

describe("useActivityFacilityDetail", () => {
  it("searches the one installation and maps it", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({
      facility: [{ activityFacility: { id: "af1", status: "SUBMITTED_BY_SUPERVISOR", facility: { facility_name: "PHC" } } }],
    });

    const { result } = renderHook(() => useActivityFacilityDetail("af1", { enabled: true }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      { tenantId: "in", ids: ["af1"] },
      { limit: 1, offset: 0 },
      "token-1",
      employee,
    );
    expect(result.current.data?.facility).toMatchObject({ id: "af1", facilityName: "PHC" });
  });

  it("is null when the installation isn't found", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({ facility: [] });

    const { result } = renderHook(() => useActivityFacilityDetail("af1", { enabled: true }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("doesn't search when the module says no", () => {
    renderHook(() => useActivityFacilityDetail("af1", { enabled: false }), { wrapper });

    expect(searchActivityFacilities).not.toHaveBeenCalled();
  });
});

describe("useFacilityAssets", () => {
  it("groups the assets and resolves their photos in one filestore call", async () => {
    vi.mocked(searchAssets).mockResolvedValue([
      { assetId: "a1", assetTypeID: "PANEL", documents: [{ documentType: "ASSET", fileStore: "f1" }] },
      { assetId: "a2", assetTypeID: "PANEL", documents: [{ documentType: "ASSET", fileStore: "f1" }] },
    ]);
    vi.mocked(fetchFileUrls).mockResolvedValue({ fileStoreIds: [{ id: "f1", url: "https://f1" }] });

    const { result } = renderHook(() => useFacilityAssets("af1", { enabled: true }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAssets).toHaveBeenCalledWith(
      { tenantId: "in", activityFacilityID: "af1" },
      { limit: 1000, offset: 0 },
      "token-1",
      employee,
    );
    expect(fetchFileUrls).toHaveBeenCalledWith(["f1"], "in", "token-1", employee);
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].items[1].imageUrls).toEqual(["https://f1"]);
  });

  it("doesn't search when the module says no", () => {
    renderHook(() => useFacilityAssets("af1", { enabled: false }), { wrapper });

    expect(searchAssets).not.toHaveBeenCalled();
  });
});

describe("useInstallationImageCriteria", () => {
  it("reads the installation images asked for the system type", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      InstallationImages: [
        { InstallationImage: [{ code: "SITE", short_title: "Site", system_types: [{ code: "OFF_GRID", order: 1 }] }] },
      ],
    });

    const { result } = renderHook(() => useInstallationImageCriteria("OFF_GRID"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("state", "common-masters", ["InstallationImages"], "token-1", employee);
    expect(result.current.data).toEqual([{ code: "SITE", shortTitle: "Site", description: undefined, requiredCount: undefined }]);
  });
});

describe("useSectionDocuments", () => {
  const detail: FacilityReviewDetail = {
    facility: { id: "af1", facilityName: "PHC", status: "SUBMITTED_BY_SUPERVISOR", canAct: true, isRectificationSite: false },
    auditTrail: [],
    latestAction: "SUBMIT_REPORT_A",
    workflowDocuments: [
      { documentType: "INSTALLATION_REPORT_BOM", fileStoreId: "r1" },
      { documentType: "INSTALLATION_REPORT", fileStoreId: "r2" },
      { documentType: "PANEL-IMAGE", fileStoreId: "p1" },
    ],
  };

  it("loads only the opened sections, with file details for documents", async () => {
    vi.mocked(fetchFileUrls).mockResolvedValue({
      fileStoreIds: [
        { id: "r1", url: "https://s/r1.pdf" },
        { id: "r2", url: "https://s/r2.pdf" },
      ],
    });
    vi.mocked(fetchFileHeaders)
      .mockResolvedValueOnce({ contentDisposition: null, contentType: "application/pdf", contentLength: "1024" })
      .mockRejectedValueOnce(new Error("cors"));

    const { result } = renderHook(() => useSectionDocuments(detail, ["INSTALLATION_COMPLETION_REPORT"]), { wrapper });

    await waitFor(() => expect(result.current.INSTALLATION_COMPLETION_REPORT.data).toBeDefined());
    expect(fetchFileUrls).toHaveBeenCalledWith(["r1", "r2"], "in", "token-1", employee);
    const documents = result.current.INSTALLATION_COMPLETION_REPORT.data!;
    expect(documents.report).toMatchObject({ name: "r1.pdf", size: "1 KB", fileType: "pdf" });
    // A file whose details can't be read is still listed.
    expect(documents.supportingDocuments).toEqual([expect.objectContaining({ name: "r2.pdf" })]);
  });

  it("doesn't read file details for photos", async () => {
    vi.mocked(fetchFileUrls).mockResolvedValue({ fileStoreIds: [{ id: "p1", url: "https://s/p1" }] });

    const { result } = renderHook(() => useSectionDocuments(detail, ["PANEL"]), { wrapper });

    await waitFor(() => expect(result.current.PANEL.data).toBeDefined());
    expect(result.current.PANEL.data?.images).toEqual(["https://s/p1"]);
    expect(fetchFileHeaders).not.toHaveBeenCalled();
  });
});
