import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchFileUrls: vi.fn(),
  fetchMdmsMasters: vi.fn(),
  tenantId: () => "state",
}));
vi.mock("../services/activity-facility", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/activity-facility")>()),
  searchActivityFacilities: vi.fn(),
  updateActivityFacilityWorkflow: vi.fn(),
}));
vi.mock("../services/asset", () => ({ searchAssets: vi.fn() }));
vi.mock("../services/file-details", () => ({ fetchFileHeaders: vi.fn() }));
vi.mock("../services/installation-report", () => ({ fetchInstallationReportFile: vi.fn() }));
vi.mock("../utils/installation-report-zip", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/installation-report-zip")>()),
  saveFile: vi.fn(),
}));

import { fetchFileUrls, fetchMdmsMasters, useAuthStore } from "@/shared";
import { searchActivityFacilities, updateActivityFacilityWorkflow } from "../services/activity-facility";
import { searchAssets } from "../services/asset";
import { fetchFileHeaders } from "../services/file-details";
import { fetchInstallationReportFile } from "../services/installation-report";
import type { FacilityReviewDetail } from "../types/facility-review";
import { IR_REVIEWER_ROLE } from "../utils/access";
import { saveFile } from "../utils/installation-report-zip";
import { useDownloadReviewReport } from "./use-download-review-report";
import { useFacilityAssets } from "./use-facility-assets";
import { useFacilityReview } from "./use-facility-review";
import { useInstallationImageCriteria, useRejectionReasonOptions } from "./use-review-masters";
import { useSectionDocuments } from "./use-section-documents";
import { toSubmitReviewBody, useSubmitReview } from "./use-submit-review";

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] };
let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.clearAllMocks();
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useFacilityReview", () => {
  it("searches the one installation assigned to the reviewer and maps it", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({
      facility: [{ activityFacility: { id: "af1", status: "SUBMITTED_BY_SUPERVISOR", facility: { facility_name: "PHC" } } }],
    });

    const { result } = renderHook(() => useFacilityReview("af1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchActivityFacilities).toHaveBeenCalledWith(
      { tenantId: "in", ids: ["af1"], assignedRoles: [IR_REVIEWER_ROLE] },
      { limit: 1, offset: 0 },
      "token-1",
      reviewer,
    );
    expect(result.current.data?.facility).toMatchObject({ id: "af1", facilityName: "PHC" });
  });

  it("is null when the installation isn't found", async () => {
    vi.mocked(searchActivityFacilities).mockResolvedValue({ facility: [] });

    const { result } = renderHook(() => useFacilityReview("af1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("doesn't search for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    renderHook(() => useFacilityReview("af1"), { wrapper });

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

    const { result } = renderHook(() => useFacilityAssets("af1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(searchAssets).toHaveBeenCalledWith(
      { tenantId: "in", activityFacilityID: "af1" },
      { limit: 1000, offset: 0 },
      "token-1",
      reviewer,
    );
    expect(fetchFileUrls).toHaveBeenCalledWith(["f1"], "in", "token-1", reviewer);
    expect(result.current.data).toHaveLength(1);
    expect(result.current.data?.[0].items[1].imageUrls).toEqual(["https://f1"]);
  });
});

describe("review masters", () => {
  it("reads the installation images asked for the system type", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      InstallationImages: [
        { InstallationImage: [{ code: "SITE", short_title: "Site", system_types: [{ code: "OFF_GRID", order: 1 }] }] },
      ],
    });

    const { result } = renderHook(() => useInstallationImageCriteria("OFF_GRID"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("state", "common-masters", ["InstallationImages"], "token-1", reviewer);
    expect(result.current.data).toEqual([{ code: "SITE", shortTitle: "Site", description: undefined, requiredCount: undefined }]);
  });

  it("reads the rejection reasons, Other last", async () => {
    vi.mocked(fetchMdmsMasters).mockResolvedValue({
      RejectionReasons: [{ code: "OTHER", name: "Other" }, { code: "B", name: "Blurry" }, { code: "X" }],
    });

    const { result } = renderHook(() => useRejectionReasonOptions(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(fetchMdmsMasters).toHaveBeenCalledWith("state", "Installation", ["RejectionReasons"], "token-1", reviewer);
    expect(result.current.data).toEqual([
      { code: "B", name: "Blurry" },
      { code: "OTHER", name: "Other" },
    ]);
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
    expect(fetchFileUrls).toHaveBeenCalledWith(["r1", "r2"], "in", "token-1", reviewer);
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

describe("toSubmitReviewBody", () => {
  it("approves with no comments, sending the documents back", () => {
    expect(
      toSubmitReviewBody({ activityFacilityId: "af1", decision: "approve", documents: [{ fileStoreId: "f1" }] }),
    ).toEqual({
      activityFacilityId: "af1",
      workflow: { action: "APPROVE", comment: "Approved by Installation Reviewer", documents: [{ fileStoreId: "f1" }] },
      transactions: [{ comments: [] }],
    });
  });

  it("rejects with one comment per reason", () => {
    const body = toSubmitReviewBody({
      activityFacilityId: "af1",
      decision: "reject",
      documents: [],
      reasons: { PANEL: [{ id: "1", reason: "Blurry", comment: "" }] },
      sectionLabels: { PANEL: "Panel Summary" },
    });

    expect(body.workflow.action).toBe("REJECT_AND_ASSIGN_FOR_FIELD_QC");
    expect(body.workflow.comment).toBe("Rejected by Installation Reviewer");
    expect(body.transactions[0].comments).toEqual([
      {
        commentMessage: JSON.stringify({ reason: "Blurry", comment: "", sectionLabel: "Panel Summary" }),
        assetType: "PANEL",
      },
    ]);
  });
});

describe("useSubmitReview", () => {
  it("sends the decision and refreshes the lists it appears in", async () => {
    vi.mocked(updateActivityFacilityWorkflow).mockResolvedValue({});
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useSubmitReview(), { wrapper });
    await act(() => result.current.mutateAsync({ activityFacilityId: "af1", decision: "approve", documents: [] }));

    expect(updateActivityFacilityWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ activityFacilityId: "af1" }),
      "token-1",
      reviewer,
    );
    expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey?.[0])).toEqual([
      "ir-review-facilities",
      "ir-installation-plans",
      "ir-facility-review",
    ]);
  });
});

describe("useDownloadReviewReport", () => {
  it("saves a PDF under the shown name", async () => {
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["%PDF-1.7"]));

    const { result } = renderHook(() => useDownloadReviewReport(), { wrapper });
    await act(() => result.current.mutateAsync({ url: "https://s/r", filename: "PHC_Project.pdf" }));

    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "PHC_Project.pdf");
  });

  it("refuses a file that isn't a PDF", async () => {
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["<html>"]));

    const { result } = renderHook(() => useDownloadReviewReport(), { wrapper });

    await expect(result.current.mutateAsync({ url: "https://s/r", filename: "a.pdf" })).rejects.toThrow("not a PDF");
    expect(saveFile).not.toHaveBeenCalled();
  });
});
