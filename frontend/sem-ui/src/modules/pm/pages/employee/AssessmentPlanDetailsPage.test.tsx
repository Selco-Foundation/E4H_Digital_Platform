import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { AssessmentFacility, AssessmentPlanDetail } from "../../types/assessment-details";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: Record<string, unknown> = { pageOffset: 0 };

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
  useParams: () => ({ projectId: "p1", assessmentId: "ap1" }),
  useSearch: () => mockSearch,
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-assessment-details", () => ({
  useAssessmentPlanDetail: vi.fn(),
  useAssessmentFacilities: vi.fn(),
  useFacilityMasters: vi.fn(),
  useBulkFacilityDecision: vi.fn(),
  useCompleteAssessmentPlan: vi.fn(),
  useExportAssessmentFacilities: vi.fn(),
}));
vi.mock("../../hooks/use-project", () => ({ useProject: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore, useBoundary } from "@/shared";
import { toast } from "@/ui";
import {
  useAssessmentFacilities,
  useAssessmentPlanDetail,
  useBulkFacilityDecision,
  useCompleteAssessmentPlan,
  useExportAssessmentFacilities,
  useFacilityMasters,
} from "../../hooks/use-assessment-details";
import { useProject } from "../../hooks/use-project";
import { AssessmentPlanDetailsPage } from "./AssessmentPlanDetailsPage";

const initialAuth = useAuthStore.getState();

const activePlan: AssessmentPlanDetail = {
  id: "ap1",
  tenantId: "in",
  name: "AP-BR-01",
  status: "ACTIVE",
  healthFacilityCount: 2,
  geographyDetails: { state: "BR", districts: ["D1"], blocks: ["B1"] },
  metrics: { remoteAssessmentDone: 2, remoteAssessmentTotal: 2, eligible: 1, notEligible: 0 },
};

const row = (overrides: Partial<AssessmentFacility>): AssessmentFacility => ({
  id: "pf1",
  name: "PHC One",
  facilityType: "PHC",
  district: "Bhojpur",
  block: "Arrah",
  remoteStatus: "QUALIFIED",
  onSiteStatus: "NOT_INITIATED",
  result: "PENDING",
  ...overrides,
});

let decide: Mock;
let complete: Mock;
let exportFacilities: Mock;
const mutation = (mutate: Mock) => ({ mutate, isPending: false }) as never;

function withPlan(plan: AssessmentPlanDetail | null) {
  vi.mocked(useAssessmentPlanDetail).mockReturnValue({
    data: plan,
    isLoading: false,
    isSuccess: true,
    isError: false,
  } as never);
}

function withFacilities(facilities: AssessmentFacility[], totalCount = facilities.length) {
  vi.mocked(useAssessmentFacilities).mockReturnValue({
    data: { facilities, totalCount },
    isPending: false,
    isError: false,
  } as never);
}

const table = () => screen.getAllByRole("table")[0];

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withPlan(activePlan);
  withFacilities([
    row({ id: "pf1", name: "PHC One" }),
    row({ id: "pf2", name: "PHC Two", remoteStatus: "PENDING_NO_ANSWER", result: "" }),
  ]);
  vi.mocked(useProject).mockReturnValue({ data: { name: "PRJ-2026-01" } } as never);
  vi.mocked(useBoundary).mockReturnValue({
    data: {
      districts: [
        { code: "D1", parentCode: "BR" },
        { code: "D2", parentCode: "BR" },
      ],
      blocks: [{ code: "B1", parentCode: "D1" }],
    },
  } as never);
  vi.mocked(useFacilityMasters).mockReturnValue({
    data: { categories: [], types: [{ code: "PHC", name: "Primary Health Centre" }] },
  } as never);
  decide = vi.fn();
  complete = vi.fn();
  exportFacilities = vi.fn();
  vi.mocked(useBulkFacilityDecision).mockReturnValue(mutation(decide));
  vi.mocked(useCompleteAssessmentPlan).mockReturnValue(mutation(complete));
  vi.mocked(useExportAssessmentFacilities).mockReturnValue(mutation(exportFacilities));
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("AssessmentPlanDetailsPage", () => {
  it("shows the plan's counts and its facilities with their statuses, each opening its details", () => {
    render(<AssessmentPlanDetailsPage />);

    expect(screen.getByRole("heading", { name: "AP-BR-01" })).toBeInTheDocument();
    expect(screen.getByText("Total Facilities").nextSibling).toHaveTextContent("2");
    expect(screen.getByText("Remote Assessments").nextSibling).toHaveTextContent("2 / 2");

    const firstRow = within(table()).getByRole("link", { name: "PHC One" }).closest("tr")!;
    expect(within(table()).getByRole("link", { name: "PHC One" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/pm/project/p1/assessment/ap1/facilities/pf1/details",
    );
    expect(within(firstRow).getByText("Primary Health Centre")).toBeInTheDocument();
    // No translations load in tests, so a status shows its code.
    expect(within(firstRow).getByText("QUALIFIED")).toBeInTheDocument();
    expect(within(firstRow).getByText("NOT_INITIATED")).toBeInTheDocument();
  });

  it("asks to confirm, then sends the ticked facilities for an on-site assessment", () => {
    decide.mockImplementation((_vars, { onSuccess }) => onSuccess({ updatedCount: 1, failedCount: 0 }));
    render(<AssessmentPlanDetailsPage />);

    const assign = screen.getByRole("button", { name: "Assign for On-site Assessment" });
    expect(assign).toBeDisabled();
    fireEvent.click(within(table()).getByRole("checkbox", { name: "PHC One" }));
    expect(assign).toBeEnabled();
    fireEvent.click(assign);

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText(/1 facilities to 'PENDING'/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Assign for On-site Assessment" }));

    expect(decide).toHaveBeenCalledWith(
      { planId: "ap1", decisions: [{ planFacilityId: "pf1", assignForField: true }] },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalledWith("Facilities updated");
  });

  it("keeps on-site assignment off when a ticked facility can't be assigned", () => {
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(within(table()).getByRole("checkbox", { name: "Select all" }));

    expect(screen.getByText("2 facilities selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Assign for On-site Assessment" })).toBeDisabled();
  });

  it("refuses a result while a ticked facility's remote assessment has no verdict", () => {
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(within(table()).getByRole("checkbox", { name: "PHC Two" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark Eligible" }));

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Remote assessment pending")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Dismiss" }));
    expect(decide).not.toHaveBeenCalled();
  });

  it("asks a reason for a result against both assessments and sends it with the decision", () => {
    withFacilities([row({ id: "pf1", name: "PHC One", onSiteStatus: "QUALIFIED" })]);
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(within(table()).getByRole("checkbox", { name: "PHC One" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark Not Eligible" }));

    const dialog = screen.getByRole("dialog");
    const confirm = within(dialog).getByRole("button", { name: "Confirm" });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "No roof space" } });
    fireEvent.click(confirm);

    expect(decide).toHaveBeenCalledWith(
      {
        planId: "ap1",
        decisions: [{ planFacilityId: "pf1", overallStatus: "NOT_ELIGIBLE", remarks: "No roof space" }],
      },
      expect.anything(),
    );
  });

  it("warns when only some facilities could be decided", () => {
    withFacilities([row({ id: "pf1", name: "PHC One", onSiteStatus: "QUALIFIED" })]);
    decide.mockImplementation((_vars, { onSuccess }) => onSuccess({ updatedCount: 0, failedCount: 1 }));
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(within(table()).getByRole("checkbox", { name: "PHC One" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark Eligible" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Mark Eligible" }));

    expect(toast.error).toHaveBeenCalledWith("Unable to update the facilities");

    decide.mockImplementation((_vars, { onSuccess }) => onSuccess({ updatedCount: 1, failedCount: 1 }));
    fireEvent.click(within(table()).getByRole("checkbox", { name: "PHC One" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark Eligible" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Mark Eligible" }));

    expect(toast.warning).toHaveBeenCalledWith("Some facilities could not be updated (1 failed)");
  });

  it("keeps closing the plan off while a facility has no result", () => {
    render(<AssessmentPlanDetailsPage />);

    expect(screen.getByRole("button", { name: "Proceed to field plan creation" })).toBeDisabled();
  });

  it("closes the plan once every facility has a result, after a confirmation", () => {
    withPlan({ ...activePlan, metrics: { eligible: 1, notEligible: 1 } });
    complete.mockImplementation((_plan, { onSuccess }) => onSuccess());
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Proceed to field plan creation" }));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Confirm" }));

    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ id: "ap1" }), expect.anything());
    expect(toast.success).toHaveBeenCalledWith("Assessment plan completed");
  });

  it("opens the wizard on the plan to edit it", () => {
    render(<AssessmentPlanDetailsPage />);

    const cardHeader = screen.getByRole("heading", { name: "Assessment Plan Details" }).parentElement!;
    fireEvent.click(within(cardHeader).getByRole("button", { name: "Edit" }));

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/sem-ui/employee/pm/project/p1/assessment/create",
      search: { assessmentId: "ap1", step: 1 },
    });
  });

  it("locks a closed plan: no edit, no ticks and no decisions", () => {
    withPlan({ ...activePlan, status: "CLOSED" });
    render(<AssessmentPlanDetailsPage />);

    expect(screen.getByRole("button", { name: "Edit" })).toBeDisabled();
    expect(within(table()).queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mark Eligible" })).not.toBeInTheDocument();
  });

  it("downloads the facilities with the list's filters", () => {
    mockSearch = { pageOffset: 0, district: ["D1"], result: ["ELIGIBLE"] };
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Download" }));

    expect(exportFacilities).toHaveBeenCalledWith(
      { planId: "ap1", filters: { districts: ["D1"], overallStatuses: ["ELIGIBLE"] } },
      expect.anything(),
    );
    expect(useAssessmentFacilities).toHaveBeenLastCalledWith(
      expect.objectContaining({ filters: { districts: ["D1"], overallStatuses: ["ELIGIBLE"] }, pageOffset: 0 }),
    );
  });

  it("clears every filter from the first page", () => {
    mockSearch = { pageOffset: 20, category: ["PRIMARY"], block: ["B1"] };
    render(<AssessmentPlanDetailsPage />);

    fireEvent.click(screen.getByRole("button", { name: "clear all filters" }));

    const { search } = mockNavigate.mock.calls.at(-1)![0] as { search: (prev: object) => Record<string, unknown> };
    expect(search(mockSearch)).toMatchObject({ pageOffset: 0, category: undefined, block: undefined });
  });
});
