import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { AssessmentPlanDetail } from "../../types/assessment-details";
import type {
  AssessmentFacilityDetail,
  AssessmentFormSchema,
  AssessmentSubmission,
} from "../../types/assessment-facility-details";

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui")>()),
  toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
}));
vi.mock("@tanstack/react-router", () => ({
  useParams: () => ({ projectId: "p1", assessmentId: "ap1", planFacilityId: "pf1" }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-assessment-details", () => ({
  useAssessmentPlanDetail: vi.fn(),
  useAssessmentFacilityDetail: vi.fn(),
  useAssessmentFormSchemas: vi.fn(),
  useFacilityMasters: vi.fn(),
  useFacilityDecision: vi.fn(),
}));
vi.mock("../../hooks/use-project", () => ({ useProject: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { toast } from "@/ui";
import {
  useAssessmentFacilityDetail,
  useAssessmentFormSchemas,
  useAssessmentPlanDetail,
  useFacilityDecision,
  useFacilityMasters,
} from "../../hooks/use-assessment-details";
import { useProject } from "../../hooks/use-project";
import { AssessmentFacilityDetailsPage } from "./AssessmentFacilityDetailsPage";

const initialAuth = useAuthStore.getState();

const activePlan: AssessmentPlanDetail = { id: "ap1", tenantId: "in", name: "AP-BR-01", status: "ACTIVE" };

const facility = (overrides: Partial<AssessmentFacilityDetail> = {}): AssessmentFacilityDetail => ({
  id: "pf1",
  name: "PHC Arrah",
  facilityType: "PHC",
  district: "Bhojpur",
  block: "Arrah",
  remoteStatus: "QUALIFIED",
  onSiteStatus: "NOT_INITIATED",
  result: "PENDING",
  decisionReason: "",
  ...overrides,
});

const schemas: AssessmentFormSchema[] = [
  {
    formType: "PHONE_FORM",
    pages: [{ page: "contact", label: "Contact", properties: [{ fieldName: "contactName", label: "Contact Name" }] }],
  },
  {
    formType: "FIELD_FORM",
    pages: [{ page: "site", label: "Site", properties: [{ fieldName: "roof", label: "Roof Area" }] }],
  },
];

const submissions: AssessmentSubmission[] = [
  { assessmentPhase: "PHONE", formType: "PHONE_FORM", submissionData: { contactName: "Ravi" } },
  { assessmentPhase: "FIELD", formType: "FIELD_FORM", submissionData: { roof: 40 } },
];

let decide: Mock;

function withFacility(value: AssessmentFacilityDetail | null, facilitySubmissions: AssessmentSubmission[] = []) {
  vi.mocked(useAssessmentFacilityDetail).mockReturnValue({
    data: value ? { facility: value, submissions: facilitySubmissions } : null,
    isPending: false,
    isError: false,
  } as never);
}

function withPlan(plan: AssessmentPlanDetail) {
  vi.mocked(useAssessmentPlanDetail).mockReturnValue({ data: plan } as never);
}

const button = (name: string) => screen.getByRole("button", { name });

beforeEach(() => {
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withPlan(activePlan);
  withFacility(facility());
  vi.mocked(useProject).mockReturnValue({ data: { name: "PRJ-2026-01" } } as never);
  vi.mocked(useAssessmentFormSchemas).mockReturnValue({ data: schemas, isPending: false } as never);
  vi.mocked(useFacilityMasters).mockReturnValue({
    data: { categories: [], types: [{ code: "PHC", name: "Primary Health Centre" }] },
  } as never);
  decide = vi.fn();
  vi.mocked(useFacilityDecision).mockReturnValue({ mutate: decide, isPending: false } as never);
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("AssessmentFacilityDetailsPage", () => {
  it("shows the facility's facts, with breadcrumbs back to its plan", () => {
    render(<AssessmentFacilityDetailsPage />);

    expect(screen.getByRole("heading", { name: "PHC Arrah" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AP-BR-01" })).toHaveAttribute(
      "href",
      expect.stringContaining("/assessment/ap1/details"),
    );
    expect(screen.getByText("Primary Health Centre")).toBeInTheDocument();
    expect(screen.getByText("Bhojpur / Arrah")).toBeInTheDocument();
    expect(screen.getByText("QUALIFIED")).toBeInTheDocument();
    // The remote verdict points to Eligible; the on-site one hasn't started.
    expect(screen.getByText("ELIGIBLE")).toBeInTheDocument();
    expect(screen.getByText("AWAITING_RESULT")).toBeInTheDocument();
    expect(screen.queryByText("Decision Reason")).not.toBeInTheDocument();
  });

  it("shows the decision reason when one was given", () => {
    withFacility(facility({ result: "ELIGIBLE", decisionReason: "Grid is unreliable" }));
    render(<AssessmentFacilityDetailsPage />);

    expect(screen.getByText("Decision Reason")).toBeInTheDocument();
    expect(screen.getByText("Grid is unreliable")).toBeInTheDocument();
  });

  it("shows the remote and on-site answers, open, and only those that exist", () => {
    withFacility(facility(), submissions);
    const { unmount } = render(<AssessmentFacilityDetailsPage />);

    expect(screen.getByRole("button", { name: "Remote Assessment Responses" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Ravi")).toBeInTheDocument();
    expect(screen.getByText("40")).toBeInTheDocument();
    unmount();

    withFacility(facility(), [submissions[0]]);
    render(<AssessmentFacilityDetailsPage />);
    expect(screen.queryByRole("button", { name: "On-site Assessment Responses" })).not.toBeInTheDocument();
  });

  it("enables the decisions the facility allows", () => {
    render(<AssessmentFacilityDetailsPage />);

    expect(button("Assign for On-site Assessment")).toBeEnabled();
    expect(button("Mark Eligible")).toBeEnabled();
    expect(button("Mark Not Eligible")).toBeEnabled();
  });

  it("assigns the facility for an on-site assessment after confirming, naming it", () => {
    decide.mockImplementation((_decision, { onSuccess }) => onSuccess());
    render(<AssessmentFacilityDetailsPage />);

    fireEvent.click(button("Assign for On-site Assessment"));
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("This will change the status of PHC Arrah to 'PENDING'.")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Assign for On-site Assessment" }));

    expect(decide).toHaveBeenCalledWith({ planFacilityId: "pf1", assignForField: true }, expect.anything());
    expect(toast.success).toHaveBeenCalledWith("Facilities updated");
  });

  it("refuses a result while the remote assessment has no verdict", () => {
    withFacility(facility({ remoteStatus: "PENDING_NO_ANSWER" }));
    render(<AssessmentFacilityDetailsPage />);

    fireEvent.click(button("Mark Eligible"));

    expect(within(screen.getByRole("alertdialog")).getByText("Remote assessment pending")).toBeInTheDocument();
    expect(decide).not.toHaveBeenCalled();
  });

  it("asks a reason for a result against both assessments, and sends it", () => {
    withFacility(facility({ remoteStatus: "QUALIFIED", onSiteStatus: "QUALIFIED" }));
    render(<AssessmentFacilityDetailsPage />);

    fireEvent.click(button("Mark Not Eligible"));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Reason/), { target: { value: "  Roof is unsafe " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Confirm" }));

    expect(decide).toHaveBeenCalledWith(
      { planFacilityId: "pf1", overallStatus: "NOT_ELIGIBLE", remarks: "Roof is unsafe" },
      expect.anything(),
    );
  });

  it("shows the API's message when the decision fails", () => {
    decide.mockImplementation((_decision, { onError }) =>
      onError({ isAxiosError: true, response: { data: { Errors: [{ message: "Not allowed" }] } } }),
    );
    withFacility(facility({ onSiteStatus: "QUALIFIED" }));
    render(<AssessmentFacilityDetailsPage />);

    fireEvent.click(button("Mark Eligible"));
    fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Mark Eligible" }));

    expect(toast.error).toHaveBeenCalledWith("Unable to update the facilities", { description: expect.any(String) });
  });

  it("offers no decisions once the plan is closed", () => {
    withPlan({ ...activePlan, status: "CLOSED" });
    render(<AssessmentFacilityDetailsPage />);

    expect(screen.queryByRole("button", { name: "Mark Eligible" })).not.toBeInTheDocument();
  });

  it("says so when there is no such facility", () => {
    withFacility(null);
    render(<AssessmentFacilityDetailsPage />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
  });
});
