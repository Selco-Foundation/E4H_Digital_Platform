import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());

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
  useNavigate: () => mockNavigate,
  useParams: () => ({ planId: "a1", activityId: "af1" }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-installation-plans", () => ({ useInstallationPlans: vi.fn() }));
vi.mock("../../hooks/use-facility-review", () => ({ useFacilityReview: vi.fn() }));
vi.mock("../../hooks/use-facility-assets", () => ({ useFacilityAssets: vi.fn() }));
vi.mock("../../hooks/use-review-masters", () => ({
  useInstallationImageCriteria: vi.fn(),
  useRejectionReasonOptions: vi.fn(),
}));
vi.mock("../../hooks/use-section-documents", () => ({ useSectionDocuments: vi.fn(() => ({})) }));
vi.mock("../../hooks/use-submit-review", () => ({ useSubmitReview: vi.fn() }));
vi.mock("../../hooks/use-download-review-report", () => ({ useDownloadReviewReport: vi.fn() }));

import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { useDownloadReviewReport } from "../../hooks/use-download-review-report";
import { useFacilityAssets } from "../../hooks/use-facility-assets";
import { useFacilityReview } from "../../hooks/use-facility-review";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import { useInstallationImageCriteria, useRejectionReasonOptions } from "../../hooks/use-review-masters";
import { useSectionDocuments } from "../../hooks/use-section-documents";
import { useSubmitReview } from "../../hooks/use-submit-review";
import type { FacilityReviewDetail } from "../../types/facility-review";
import { IR_REVIEWER_ROLE } from "../../utils/access";
import { FacilityReview } from "./FacilityReview";

const initialAuth = useAuthStore.getState();
const submitMutate = vi.fn();

const detail = (overrides: Partial<FacilityReviewDetail["facility"]> = {}): FacilityReviewDetail => ({
  facility: {
    id: "af1",
    facilityName: "PHC One",
    projectName: "Project X",
    status: "SUBMITTED_BY_SUPERVISOR",
    canAct: true,
    isRectificationSite: false,
    ...overrides,
  },
  auditTrail: [],
  latestAction: "SUBMIT_REPORT_A",
  workflowDocuments: [{ documentType: "PANEL-IMAGE", fileStoreId: "f1" }],
});

function mockReview(state: Record<string, unknown>) {
  vi.mocked(useFacilityReview).mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useFacilityReview>);
}

beforeEach(() => {
  mockNavigate.mockClear();
  submitMutate.mockReset();
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] } });
  vi.mocked(useInstallationPlans).mockReturnValue({
    data: { plans: [{ id: "a1", name: "Plan A" }], totalCount: 1 },
  } as unknown as ReturnType<typeof useInstallationPlans>);
  vi.mocked(useFacilityAssets).mockReturnValue({
    data: [{ assetType: "PANEL", count: 1, items: [] }],
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useFacilityAssets>);
  vi.mocked(useInstallationImageCriteria).mockReturnValue({
    data: [],
    isPending: false,
  } as unknown as ReturnType<typeof useInstallationImageCriteria>);
  vi.mocked(useRejectionReasonOptions).mockReturnValue({
    data: [{ code: "B", name: "Blurry" }],
  } as unknown as ReturnType<typeof useRejectionReasonOptions>);
  vi.mocked(useSubmitReview).mockReturnValue({
    mutate: submitMutate,
    isPending: false,
  } as unknown as ReturnType<typeof useSubmitReview>);
  vi.mocked(useDownloadReviewReport).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useDownloadReviewReport>);
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => {});
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("FacilityReview", () => {
  it("renders nothing for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });
    mockReview({ data: detail() });

    const { container } = render(<FacilityReview />);

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the facility, its plan in the breadcrumbs, and its sections", () => {
    mockReview({ data: detail() });

    render(<FacilityReview />);

    expect(screen.getByRole("heading", { name: "PHC One" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Plan A" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/ir/installation-plans/a1/activities",
    );
    expect(screen.getByRole("button", { name: "PANEL" })).toBeInTheDocument();
  });

  it("loads a section's documents once it is opened", async () => {
    mockReview({ data: detail() });

    render(<FacilityReview />);
    await userEvent.click(screen.getByRole("button", { name: "PANEL" }));

    expect(vi.mocked(useSectionDocuments)).toHaveBeenLastCalledWith(expect.anything(), ["PANEL"]);
  });

  it("approves after confirming, then goes back to the worklist", async () => {
    mockReview({ data: detail() });
    submitMutate.mockImplementation((_input, { onSuccess }) => onSuccess());

    render(<FacilityReview />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(submitMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        activityFacilityId: "af1",
        decision: "approve",
        documents: [{ documentType: "PANEL-IMAGE", fileStoreId: "f1" }],
      }),
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/sem-ui/employee/ir/installation-plans/a1/activities" });
  });

  it("rejects with the reasons given, each saved with its section's title", async () => {
    mockReview({ data: detail() });

    render(<FacilityReview />);
    await userEvent.click(screen.getByRole("button", { name: "Add Rejection Reason" }));
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: "Blurry" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Reject" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(submitMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        decision: "reject",
        reasons: { PANEL: [expect.objectContaining({ reason: "Blurry", comment: "" })] },
        sectionLabels: { PANEL: "PANEL" },
      }),
      expect.anything(),
    );
  });

  it("shows the API's message when the decision fails", async () => {
    mockReview({ data: detail() });
    submitMutate.mockImplementation((_input, { onError }) =>
      onError({ response: { data: { Errors: [{ message: "Already decided" }] } } }),
    );

    render(<FacilityReview />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(toast.error).toHaveBeenCalledWith(expect.any(String), { description: "Already decided" });
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("offers no decision once the report isn't waiting for this reviewer", () => {
    mockReview({ data: detail({ status: "APPROVED" }) });

    render(<FacilityReview />);

    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Rejection Reason" })).not.toBeInTheDocument();
  });

  it("says so when the installation can't be found", () => {
    mockReview({ data: null });

    render(<FacilityReview />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
  });
});
