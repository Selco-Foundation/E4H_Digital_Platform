import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The route's search params: `navigate({ search })` updates them and re-renders the page, as the router does.
const route = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  listeners: new Set<() => void>(),
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useNavigate: () => (opts: { to?: string; search?: (prev: Record<string, unknown>) => Record<string, unknown> }) => {
    route.navigate(opts);
    if (opts.search) {
      route.search = opts.search(route.search);
      route.listeners.forEach((listener) => listener());
    }
    return Promise.resolve();
  },
  useSearch: () =>
    useSyncExternalStore(
      (listener) => {
        route.listeners.add(listener);
        return () => route.listeners.delete(listener);
      },
      () => route.search,
    ),
  useParams: () => ({ facilityId: "FAC-1", activityId: "a1", planFacilityId: "p1" }),
}));
vi.mock("@/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui")>()),
  TopBar: ({
    title,
    breadcrumbs,
    actions,
  }: {
    title: string;
    breadcrumbs: Array<{ label: string; to?: string }>;
    actions?: ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      <nav>{breadcrumbs.map((crumb) => crumb.label).join(" > ")}</nav>
      {actions}
    </header>
  ),
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  saveBlob: vi.fn(),
}));
vi.mock("../../services/facility");
vi.mock("../../services/ingestion");
vi.mock("../../hooks/use-fa-boundaries", () => ({
  useFaBoundaries: () => ({
    data: {
      states: [{ code: "S1", parentCode: "" }],
      districts: [{ code: "D1", parentCode: "S1" }],
      blocks: [{ code: "B1", parentCode: "D1" }],
      facilities: [],
    },
  }),
}));
vi.mock("../../hooks/use-facility-masters", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../hooks/use-facility-masters")>()),
  useFacilityMasters: () => ({
    data: {
      categories: [{ code: "HEALTH", name: "Health" }],
      types: [{ code: "PHC", name: "Primary Health Centre", facilityCategory: "HEALTH" }],
      designTypes: [{ code: "DT1", name: "Design One" }],
    },
  }),
}));
vi.mock("../../hooks/use-vendors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../hooks/use-vendors")>()),
  useVendorOrganisations: () => ({ data: [{ code: "V1", name: "Sun Works" }, { code: "V2", name: "Volt" }] }),
}));
vi.mock("../../hooks/use-activities", () => ({
  useActivityTypes: () => ({ data: [] }),
  useFacilityActivities: vi.fn(),
}));
vi.mock("../../hooks/use-assets", () => ({
  useAssets: vi.fn(),
  useAssetTypes: () => ({ data: [{ code: "PANEL", name: "Panel" }] }),
}));
vi.mock("../../hooks/use-amc", () => ({ useAmcConfigurations: vi.fn(), useAmcVisits: vi.fn() }));
vi.mock("../../hooks/use-activity-report", () => ({ useActivityReport: vi.fn(), useAssetPhotos: vi.fn() }));
vi.mock("../../hooks/use-assessment", () => ({ useAssessmentFacility: vi.fn(), useAssessmentFormSchemas: vi.fn() }));

import { saveBlob, useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { useFacilityActivities } from "../../hooks/use-activities";
import { useActivityReport, useAssetPhotos } from "../../hooks/use-activity-report";
import { useAmcConfigurations, useAmcVisits } from "../../hooks/use-amc";
import { useAssessmentFacility, useAssessmentFormSchemas } from "../../hooks/use-assessment";
import { useAssets } from "../../hooks/use-assets";
import {
  createFacility,
  searchFacilities,
  searchFacilityVendors,
  updateFacility,
  updateFacilityVendors,
} from "../../services/facility";
import { downloadFacilityTemplate, exportFacilities, ingestFacilityFile, validateFacilityFile } from "../../services/ingestion";
import type { FacilityRecord } from "../../types/facility";
import { toAsset } from "../../utils/assets";
import { ActivityDetailPage } from "./ActivityDetailPage";
import { AssessmentDetailPage } from "./AssessmentDetailPage";
import { BulkAddFacilitiesPage } from "./BulkAddFacilitiesPage";
import { FacilityDetailPage } from "./FacilityDetailPage";
import { FacilityListPage } from "./FacilityListPage";

const FACILITY: FacilityRecord = {
  facility_id: "FAC-1",
  facility_name: "PHC One",
  facility_category: "HEALTH",
  facility_type: "PHC",
  facility_poc_name: "Asha",
  facility_poc_phone: "9999999999",
  hfr_id: "HFR1",
  isActive: true,
  isOnmReady: true,
  boundary: { state: "S1", district: "D1", block: "B1" },
  facility_details: { solar_solution_design_type: "DT1" },
};

const loaded = (data: unknown) => ({ data, isLoading: false, isError: false }) as never;
const initialAuth = useAuthStore.getState();
const user = userEvent.setup({ applyAccept: false });

function renderPage(page: ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}>{page}</QueryClientProvider>);
}

/** The desktop table: phones get cards with the same details, which are in the page too. */
const inTable = async () => within(await screen.findByRole("table"));

beforeEach(() => {
  vi.resetAllMocks();
  route.search = { pageOffset: 0, pageSize: 10 };
  useAuthStore.setState({ accessToken: "token-1", user: { userName: "fa1", roles: [{ code: "FACILITY_ADMIN" }] } });
  vi.mocked(searchFacilities).mockResolvedValue({ facilities: [FACILITY], totalCount: 25 });
  vi.mocked(searchFacilityVendors).mockResolvedValue({ organisations: [{ code: "V1", name: "Sun Works" }] });
  vi.mocked(useFacilityActivities).mockReturnValue(loaded({ activities: [], totalCount: 0 }));
  vi.mocked(useAssets).mockReturnValue(loaded([]));
  vi.mocked(useAssetPhotos).mockReturnValue(loaded(new Map()));
  vi.mocked(useAmcConfigurations).mockReturnValue(loaded({ configurations: [], totalCount: 0 }));
  vi.mocked(useAssessmentFormSchemas).mockReturnValue(loaded([]));
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("FacilityListPage", () => {
  const lastCriteria = () => vi.mocked(searchFacilities).mock.lastCall?.[0];

  it("lists facilities by the names of their codes, each linked to its details", async () => {
    renderPage(<FacilityListPage />);
    const table = await inTable();
    expect(table.getByRole("link", { name: "PHC One" })).toHaveAttribute("href", expect.stringMatching(/facilities\/FAC-1$/));
    expect(table.getByText("Primary Health Centre")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "" })).toHaveTextContent("Home > Facilities");
  });

  it("searches at once on Enter, from the first page", async () => {
    route.search = { pageOffset: 20, pageSize: 10 };
    renderPage(<FacilityListPage />);
    await inTable();
    await user.type(screen.getByRole("searchbox"), "phc{Enter}");
    await waitFor(() => expect(lastCriteria()).toEqual(expect.objectContaining({ searchText: "phc", offset: 0 })));
  });

  it("tells an unmatched search from an empty list", async () => {
    vi.mocked(searchFacilities).mockResolvedValue({ facilities: [], totalCount: 0 });
    route.search = { search: "zzz", pageOffset: 0, pageSize: 10 };
    const { unmount } = renderPage(<FacilityListPage />);
    expect(await screen.findByText("No facilities match your search")).toBeInTheDocument();
    unmount();
    route.search = { pageOffset: 0, pageSize: 10 };
    renderPage(<FacilityListPage />);
    expect(await screen.findByText("No facilities found")).toBeInTheDocument();
  });

  it("downloads what the search and filters match, and gives the API's reason when it can't", async () => {
    route.search = { search: "phc", state: ["S1"], pageOffset: 0, pageSize: 10 };
    vi.mocked(exportFacilities).mockResolvedValueOnce({ data: new Blob(["x"]), headers: {} });
    renderPage(<FacilityListPage />);
    await user.click(await screen.findByRole("button", { name: "Download" }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "facilities.xlsx"));
    expect(vi.mocked(exportFacilities).mock.calls[0][0]).toEqual({ state: ["S1"], searchText: "phc" });

    const data = new Blob([JSON.stringify({ Errors: [{ message: "Too many" }] })]);
    vi.mocked(exportFacilities).mockRejectedValueOnce({ response: { data } });
    await user.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to download facilities", { description: "Too many" }),
    );
  });

  it("checks a new facility before saving it", async () => {
    renderPage(<FacilityListPage />);
    await user.click(screen.getByRole("button", { name: "Add Facility" }));
    const dialog = within(await screen.findByRole("dialog"));
    await user.click(dialog.getByRole("button", { name: "Save" }));
    expect((await dialog.findAllByText("Required")).length).toBeGreaterThan(5);
    expect(createFacility).not.toHaveBeenCalled();
  });
});

describe("FacilityDetailPage", () => {
  const openEdit = async () => {
    renderPage(<FacilityDetailPage />);
    await user.click((await screen.findAllByRole("button", { name: /Edit/ }))[0]);
    return within(await screen.findByRole("dialog"));
  };

  it("shows the facility, its vendors and the activity tab first", async () => {
    renderPage(<FacilityDetailPage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("FAC-1 Details");
    expect(await screen.findByText("Sun Works")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Activity" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("No activities found")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Asset" }));
    expect(screen.getByText("No assets found")).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "AMC" }));
    expect(screen.getByText("No AMC found")).toBeInTheDocument();
  });

  it("says when there is no such facility", async () => {
    vi.mocked(searchFacilities).mockResolvedValue({ facilities: [] });
    renderPage(<FacilityDetailPage />);
    expect(await screen.findByText("No facilities found")).toBeInTheDocument();
  });

  it("saves an ordinary edit straight away", async () => {
    vi.mocked(updateFacility).mockResolvedValue({});
    const dialog = await openEdit();
    const name = dialog.getByLabelText(/Facility Name/);
    await user.clear(name);
    await user.type(name, "PHC Two");
    await user.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Facility updated successfully"));
    expect(vi.mocked(updateFacility).mock.calls[0][0]).toEqual(
      expect.objectContaining({ facility_id: "FAC-1", facility_name: "PHC Two", hfr_id: "HFR1" }),
    );
    expect(vi.mocked(updateFacility).mock.calls[0][0]).not.toHaveProperty("blockBoundaryCode");
  });

  it("reviews a change to an identifier first, and marks one that is already used", async () => {
    vi.mocked(updateFacility).mockRejectedValue({
      response: { data: { Errors: [{ code: "FACILITY_DUPLICATE_IDENTIFIER", message: "HFR ID 'HFR2' of facility X" }] } },
    });
    const dialog = await openEdit();
    const hfrId = dialog.getByLabelText(/HFR ID/);
    await user.clear(hfrId);
    await user.type(hfrId, "HFR2");
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByText("The PoC's login username will change from HFR1 to HFR2.")).toBeInTheDocument();
    expect(updateFacility).not.toHaveBeenCalled();
    await user.click(dialog.getByRole("button", { name: "Save changes" }));
    expect(await dialog.findByText("Already used by another facility")).toBeInTheDocument();
    expect(hfrId).toHaveValue("HFR2");
  });

  it("goes back to the list after closing a facility down, even once it can't be found", async () => {
    vi.mocked(updateFacility).mockImplementation(async () => {
      vi.mocked(searchFacilities).mockResolvedValue({ facilities: [] });
      return {};
    });
    const dialog = await openEdit();
    await user.click(dialog.getByRole("button", { name: /^Is Operational/ }));
    await user.click(await screen.findByText("No"));
    await user.click(dialog.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(route.navigate).toHaveBeenCalledWith({ to: expect.stringMatching(/\/fa\/facilities$/) as string }),
    );
    expect(vi.mocked(updateFacility).mock.calls[0][0]).toEqual(
      expect.objectContaining({ isActive: false, isOnmReady: false }),
    );
  });

  it("reviews added and removed vendors, then saves the full list", async () => {
    vi.mocked(updateFacilityVendors).mockResolvedValue({});
    renderPage(<FacilityDetailPage />);
    await screen.findByText("Sun Works");
    await user.click(screen.getAllByRole("button", { name: /Edit/ })[1]);
    const dialog = within(await screen.findByRole("dialog"));
    await user.click(dialog.getByRole("checkbox", { name: "Sun Works" }));
    await user.click(dialog.getByRole("checkbox", { name: "Volt" }));
    await user.click(dialog.getByRole("button", { name: "Save" }));
    expect(dialog.getByText("Added")).toBeInTheDocument();
    expect(dialog.getByText("Vendors that are removed will no longer see this facility's tickets.")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(updateFacilityVendors).toHaveBeenCalled());
    expect(vi.mocked(updateFacilityVendors).mock.calls[0][0]).toEqual(
      expect.objectContaining({ facilityId: "FAC-1", organisationCodes: ["V2"] }),
    );
  });

  it("links an assessment to its own page, and shows a contract's visits with their reports", async () => {
    const row = { projectName: "P", planName: "Plan", startDate: "", endDate: "", isRectification: false };
    vi.mocked(useFacilityActivities).mockReturnValue(
      loaded({
        totalCount: 2,
        activities: [
          { ...row, id: "a1", type: "Installation", isAssessment: false },
          { ...row, id: "p1", type: "Assessment", isAssessment: true },
        ],
      }),
    );
    const contract = { id: "c1", startDate: "", frequency: "6 Months", duration: "1 Year", serialNumbers: ["SN1"] };
    vi.mocked(useAmcConfigurations).mockReturnValue(
      loaded({ totalCount: 1, configurations: [{ ...contract, completedVisits: 1, totalVisits: 2 }] }),
    );
    vi.mocked(useAmcVisits).mockReturnValue(
      loaded([{ id: "v1", status: "COMPLETED", date: "01/02/2026", report: { url: "http://f/1", name: "r.pdf", size: "" } }]),
    );
    renderPage(<FacilityDetailPage />);
    const links = (await inTable()).getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(links).toEqual([
      expect.stringMatching(/FAC-1\/activities\/a1$/),
      expect.stringMatching(/FAC-1\/assessments\/p1$/),
    ]);

    await user.click(screen.getByRole("tab", { name: "AMC" }));
    const table = await inTable();
    expect(table.getByText("1/2 Completed")).toBeInTheDocument();
    await user.click(table.getByRole("button", { name: "View Reports" }));
    expect(within(await screen.findByRole("dialog")).getByRole("link", { name: "Download r.pdf" })).toBeInTheDocument();
  });
});

describe("ActivityDetailPage", () => {
  const file = { url: "http://f/x", name: "x.pdf", size: "1 KB" };

  it("shows the report: details, review history, each asset type and the completion report", async () => {
    vi.mocked(useActivityReport).mockReturnValue(
      loaded({
        summary: { activityType: "Installation", facilityName: "PHC One", capacity: "5", isRectification: true },
        auditTrail: [
          {
            id: "p1",
            status: "REJECTED",
            date: "03/02/2026",
            reasons: [{ assetType: "PANEL", items: [{ reason: "Blurry", comment: "Retake" }] }],
          },
        ],
        files: [
          { ...file, fileStoreId: "f1", kind: "video", assetType: "PANEL" },
          { ...file, fileStoreId: "f2", kind: "completionReport" },
          { ...file, fileStoreId: "f3", kind: "supporting", name: "extra.pdf" },
        ],
      }),
    );
    vi.mocked(useAssets).mockReturnValue(
      loaded([toAsset({ assetId: "x1", assetTypeID: "PANEL", serialNumber: "SN1" })]),
    );
    renderPage(<ActivityDetailPage />);

    expect(screen.getByText("Home > Facilities > PHC One > Installation")).toBeInTheDocument();
    expect(screen.getByText("5 kWp")).toBeInTheDocument();
    expect(screen.getAllByText("Blurry").length).toBeGreaterThan(0);
    expect(screen.queryByText("SN1")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Panel Summary" }));
    expect(screen.getByText("SN1")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download Video 1.mp4" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Installation Completion Report" }));
    expect(screen.getByRole("link", { name: "Download PHC One.pdf" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download extra.pdf" })).toBeInTheDocument();
  });

  it("says when there is no such activity", () => {
    vi.mocked(useActivityReport).mockReturnValue(loaded(null));
    renderPage(<ActivityDetailPage />);
    expect(screen.getByText("No activities found")).toBeInTheDocument();
  });
});

describe("AssessmentDetailPage", () => {
  it("shows the outcome and the answers, leaving typed-in answers untranslated", () => {
    vi.mocked(useAssessmentFacility).mockReturnValue(
      loaded({
        facilityName: "PHC One",
        phoneStatus: "QUALIFIED",
        submissions: [{ assessmentPhase: "PHONE", formType: "P", submissionData: { opens: "19:02" } }],
      }),
    );
    vi.mocked(useAssessmentFormSchemas).mockReturnValue(
      loaded([{ formType: "P", pages: [{ page: "1", label: "Timings", properties: [{ fieldName: "opens", label: "Opens" }] }] }]),
    );
    renderPage(<AssessmentDetailPage />);
    expect(screen.getByText("Eligible")).toBeInTheDocument();
    expect(screen.getByText("Awaiting result")).toBeInTheDocument();
    expect(screen.getByText("19:02")).toBeInTheDocument();
    expect(screen.queryByText("Site Assessment Responses")).not.toBeInTheDocument();
  });
});

describe("BulkAddFacilitiesPage", () => {
  const response = (name: string, errorCount = "0") => ({
    data: new Blob(["x"]),
    headers: { "content-disposition": `attachment; filename=${name}`, "x-error-count": errorCount },
  });
  const drop = (name: string) =>
    fireEvent.drop(screen.getByRole("button", { name: /Drag and drop/ }), {
      dataTransfer: { files: [new File(["x"], name)] },
    });

  it("needs a state before the template can be downloaded", async () => {
    vi.mocked(downloadFacilityTemplate).mockResolvedValue(response("template.xlsx"));
    renderPage(<BulkAddFacilitiesPage />);
    expect(screen.getByRole("button", { name: "Download Template" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: /State/ }));
    await user.click(await screen.findByRole("button", { name: "S1" }));
    await user.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /State/ })).toHaveTextContent(/selected$/);
    expect(screen.getByText("State (1)")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Download Template" }));
    await waitFor(() => expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "template.xlsx"));
    expect(toast.success).toHaveBeenCalledWith("Template downloaded successfully");
    await user.click(screen.getByRole("button", { name: "Remove S1" }));
    expect(screen.getByText("No state selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download Template" })).toBeDisabled();
  });

  it("adds the facilities with the O&M answer and offers the returned file", async () => {
    vi.mocked(validateFacilityFile).mockResolvedValue(response("checked.xlsx"));
    vi.mocked(ingestFacilityFile).mockResolvedValue(response("added.xlsx"));
    renderPage(<BulkAddFacilitiesPage />);
    expect(screen.getByRole("radio", { name: "No" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Yes" }));
    drop("mine.xlsx");
    expect(await screen.findByText("added.xlsx")).toBeInTheDocument();
    expect(vi.mocked(ingestFacilityFile).mock.calls[0][1]).toBe(true);
    expect(toast.success).toHaveBeenCalledWith("Facilities added successfully");
    await user.click(screen.getByRole("button", { name: "Download" }));
    expect(saveBlob).toHaveBeenCalledWith(expect.any(Blob), "added.xlsx");
    await user.click(screen.getByRole("button", { name: "Remove added.xlsx" }));
    expect(screen.queryByText("added.xlsx")).not.toBeInTheDocument();
  });

  it("gives back the marked file when rows have mistakes", async () => {
    vi.mocked(validateFacilityFile).mockResolvedValue(response("marked.xlsx", "3"));
    renderPage(<BulkAddFacilitiesPage />);
    drop("mine.xls");
    expect(await screen.findByText("marked.xlsx")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("3 facilities failed validation");
    expect(ingestFacilityFile).not.toHaveBeenCalled();
  });

  it("refuses other file types, and tells a wrong template from other failures", async () => {
    renderPage(<BulkAddFacilitiesPage />);
    drop("photo.png");
    expect(screen.getByRole("alert")).toHaveTextContent(".xls, .xlsx");
    expect(validateFacilityFile).not.toHaveBeenCalled();

    vi.mocked(validateFacilityFile).mockRejectedValueOnce({ response: { status: 400 } });
    drop("mine.xlsx");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("This file doesn't match the facility template"));
    vi.mocked(validateFacilityFile).mockRejectedValueOnce(new Error("down"));
    drop("mine.xlsx");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Failed to upload the facility data"));
  });
});
