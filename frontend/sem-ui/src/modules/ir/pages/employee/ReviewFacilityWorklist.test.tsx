import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewFacilitiesRouteSearch } from "../../routes";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearchState: ReviewFacilitiesRouteSearch = { pageOffset: 0 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  useBoundary: vi.fn(),
}));
vi.mock("@/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui")>()),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearchState,
  useParams: () => ({ planId: "a1" }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-installation-plans", () => ({ useInstallationPlans: vi.fn() }));
vi.mock("../../hooks/use-review-facilities", () => ({ useReviewFacilities: vi.fn() }));
vi.mock("../../hooks/use-bulk-approve-facilities", () => ({ useBulkApproveFacilities: vi.fn() }));
vi.mock("../../hooks/use-download-installation-reports", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../hooks/use-download-installation-reports")>()),
  useDownloadInstallationReports: vi.fn(),
}));
vi.mock("../../utils/installation-report-zip", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/installation-report-zip")>()),
  saveFile: vi.fn(),
}));

import { useAuthStore, useBoundary } from "@/shared";
import { toast } from "@/ui";
import { useBulkApproveFacilities } from "../../hooks/use-bulk-approve-facilities";
import { useDownloadInstallationReports } from "../../hooks/use-download-installation-reports";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import { useReviewFacilities } from "../../hooks/use-review-facilities";
import type { ReviewFacility } from "../../types/activity-facility";
import { IR_REVIEWER_ROLE } from "../../utils/access";
import { saveFile } from "../../utils/installation-report-zip";
import { ReviewFacilityWorklist } from "./ReviewFacilityWorklist";

const initialAuth = useAuthStore.getState();
const approveMutate = vi.fn();
const downloadMutate = vi.fn();

const facility = (id: string, overrides: Partial<ReviewFacility> = {}): ReviewFacility => ({
  id,
  facilityName: `PHC ${id}`,
  status: "SUBMITTED_BY_SUPERVISOR",
  isRectificationSite: false,
  canAct: true,
  ...overrides,
});

function mockFacilities(state: Record<string, unknown>) {
  vi.mocked(useReviewFacilities).mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useReviewFacilities>);
}

function applySearchUpdate(): ReviewFacilitiesRouteSearch {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as {
    search: (prev: ReviewFacilitiesRouteSearch) => ReviewFacilitiesRouteSearch;
  };
  return search(mockSearchState);
}

beforeEach(() => {
  mockSearchState = { pageOffset: 0 };
  mockNavigate.mockClear();
  approveMutate.mockReset();
  downloadMutate.mockReset();
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] } });
  vi.mocked(useInstallationPlans).mockReturnValue({
    data: {
      plans: [
        {
          id: "a1",
          name: "IN-INS-2027-27",
          activityType: "Installation",
          fieldPlanId: "fp1",
          activityId: "act1",
          activityCode: "INS",
          facilitiesCount: 4,
          startDate: "11/30/2026",
          endDate: "02/25/2027",
          completionRate: 25,
          pendingReviewCount: 2,
          statusCounts: { SUBMITTED_BY_SUPERVISOR: 2 },
          stateBoundaryCode: "S1",
        },
      ],
      totalCount: 1,
    },
    isLoading: false,
    isSuccess: true,
    isError: false,
  } as unknown as ReturnType<typeof useInstallationPlans>);
  vi.mocked(useBoundary).mockReturnValue({
    data: {
      districts: [{ code: "D1", parentCode: "S1" }],
      blocks: [
        { code: "B1", parentCode: "D1" },
        { code: "B2", parentCode: "D1" },
      ],
    },
  } as unknown as ReturnType<typeof useBoundary>);
  mockFacilities({
    data: { facilities: [facility("af1"), facility("af2", { status: "APPROVED_BY_QC_SPOC" })], totalCount: 12 },
  });
  vi.mocked(useBulkApproveFacilities).mockReturnValue({
    mutate: approveMutate,
    isPending: false,
  } as unknown as ReturnType<typeof useBulkApproveFacilities>);
  vi.mocked(useDownloadInstallationReports).mockReturnValue({
    mutate: downloadMutate,
    isPending: false,
  } as unknown as ReturnType<typeof useDownloadInstallationReports>);
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.warning).mockClear();
  vi.mocked(toast.error).mockClear();
});

describe("ReviewFacilityWorklist", () => {
  it("shows the plan with its installations", () => {
    render(<ReviewFacilityWorklist />);

    expect(screen.getByRole("heading", { name: "IN-INS-2027-27" })).toBeInTheDocument();
    // No activity type under the plan's name.
    expect(screen.queryByText("Installation")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Installation Plans" })).toBeInTheDocument();
    expect(screen.getByText("11/30/2026")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getByRole("link", { name: "PHC af1" })).toBeInTheDocument();
    expect(useInstallationPlans).toHaveBeenCalledWith({ ids: ["a1"] });
    expect(useBoundary).toHaveBeenCalledWith(["S1"]);
  });

  it("searches the plan's installations with the URL's search, page and filters", () => {
    mockSearchState = { search: "PHC", pageOffset: 20, district: ["D1"], status: ["PENDING_INSTALLATION"] };

    render(<ReviewFacilityWorklist />);

    expect(useReviewFacilities).toHaveBeenLastCalledWith({
      fieldPlanId: "fp1",
      activityCode: "INS",
      boundaryCodes: ["B1", "B2"],
      statuses: ["ASSIGNED_TO_FIELD_SUPERVISOR", "ASSIGNED_TO_FIELD_STAFF"],
      searchText: "PHC",
      pageOffset: 20,
      pageSize: 10,
    });
  });

  it("waits for the district's blocks before searching", () => {
    mockSearchState = { pageOffset: 0, district: ["D1"] };
    vi.mocked(useBoundary).mockReturnValue({ data: undefined } as unknown as ReturnType<typeof useBoundary>);

    render(<ReviewFacilityWorklist />);

    expect(vi.mocked(useReviewFacilities).mock.lastCall![0].fieldPlanId).toBeUndefined();
  });

  it("approves the ticked rows after confirming", async () => {
    const user = userEvent.setup();
    render(<ReviewFacilityWorklist />);

    await user.click(within(screen.getByRole("table")).getByRole("checkbox", { name: "PHC af1" }));
    await user.click(screen.getByRole("button", { name: "Approve Selected (1)" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(approveMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        isAllSelected: false,
        activityFacilityIds: ["af1"],
        fieldPlanId: "fp1",
        activityId: "act1",
      }),
      expect.anything(),
    );
    approveMutate.mock.lastCall![1].onSuccess({ outcome: "success", failedCount: 0 });
    expect(toast.success).toHaveBeenCalledWith("Installations approved");
  });

  it("approves every match with the header checkbox, and warns on a partial result", async () => {
    const user = userEvent.setup();
    mockSearchState = { search: "PHC", pageOffset: 0 };
    render(<ReviewFacilityWorklist />);

    await user.click(within(screen.getByRole("table")).getByRole("checkbox", { name: "Select all" }));
    await user.click(screen.getByRole("button", { name: "Approve Selected (All)" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(approveMutate.mock.lastCall![0]).toEqual(
      expect.objectContaining({ isAllSelected: true, searchText: "PHC", statuses: [] }),
    );
    approveMutate.mock.lastCall![1].onSuccess({ outcome: "partial", failedCount: 2 });
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("(2 failed)"));
  });

  it("shows each installation as a card on phones, ticked into the same selection as the table", async () => {
    const user = userEvent.setup();
    render(<ReviewFacilityWorklist />);

    const table = screen.getByRole("table");
    const cardLink = screen.getAllByRole("link", { name: "PHC af1" }).find((link) => !table.contains(link))!;
    expect(cardLink).toHaveAttribute("href", "/sem-ui/employee/ir/installation-plans/a1/activities/af1/review");
    const card = within(cardLink.closest("li")!);

    await user.click(card.getByRole("checkbox", { name: "PHC af1" }));

    expect(within(screen.getByRole("table")).getByRole("checkbox", { name: "PHC af1" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Approve Selected (1)" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(approveMutate.mock.lastCall![0]).toEqual(expect.objectContaining({ activityFacilityIds: ["af1"] }));
  });

  it("shows the API's message when approving fails", async () => {
    const user = userEvent.setup();
    render(<ReviewFacilityWorklist />);

    await user.click(within(screen.getByRole("table")).getByRole("checkbox", { name: "PHC af1" }));
    await user.click(screen.getByRole("button", { name: "Approve Selected (1)" }));
    await user.click(screen.getByRole("button", { name: "Approve" }));
    approveMutate.mock.lastCall![1].onError(new Error("boom"));

    expect(toast.error).toHaveBeenCalledWith("Failed to approve installations", expect.anything());
  });

  it("drops blocks of an unpicked district and starts from the first page", async () => {
    const user = userEvent.setup();
    mockSearchState = { pageOffset: 30, district: ["D1"], block: ["B1"] };
    render(<ReviewFacilityWorklist />);

    await user.click(screen.getByRole("button", { name: "Filters (2)" }));
    await user.click(screen.getByRole("checkbox", { name: "D1" }));

    expect(applySearchUpdate()).toEqual({
      pageOffset: 0,
      district: undefined,
      block: undefined,
      status: undefined,
    });
  });

  it("clears all filters", async () => {
    const user = userEvent.setup();
    mockSearchState = { pageOffset: 10, status: ["SCHEDULED"], search: "PHC" };
    render(<ReviewFacilityWorklist />);

    await user.click(screen.getByRole("button", { name: "clear all filters" }));

    expect(applySearchUpdate()).toEqual({ search: "PHC", pageOffset: 0, district: undefined, block: undefined, status: undefined });
  });

  it("downloads the plan's approved reports as one ZIP", async () => {
    const user = userEvent.setup();
    render(<ReviewFacilityWorklist />);

    await user.click(screen.getAllByRole("button", { name: "Download Reports" })[0]);

    expect(downloadMutate).toHaveBeenCalledWith("fp1", expect.anything());
    const zip = new Blob(["zip"]);
    downloadMutate.mock.lastCall![1].onSuccess(zip);
    expect(saveFile).toHaveBeenCalledWith(zip, "Installation_Reports_fp1.zip");

    downloadMutate.mock.lastCall![1].onSuccess(null);
    expect(toast.warning).toHaveBeenCalledWith("No approved installation reports are available for this plan.");
  });

  it("says when the plan has no installations", () => {
    mockFacilities({ data: { facilities: [], totalCount: 0 } });

    render(<ReviewFacilityWorklist />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
  });

  it("renders nothing without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });

    const { container } = render(<ReviewFacilityWorklist />);

    expect(container).toBeEmptyDOMElement();
  });
});
