import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  useActivityFacilityDetail: vi.fn(),
  useFacilityAssets: vi.fn(),
  useInstallationImageCriteria: vi.fn(),
  useSectionDocuments: vi.fn(() => ({})),
  useDownloadInstallationReport: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(() => Promise.resolve()),
  useParams: () => ({ fieldPlanId: "f1", facilityId: "af1" }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-field-plans", () => ({ useFieldPlan: vi.fn() }));

import {
  PROJECT_MANAGER_ROLE,
  useActivityFacilityDetail,
  useAuthStore,
  useDownloadInstallationReport,
  useFacilityAssets,
  useInstallationImageCriteria,
  useSectionDocuments,
  type FacilityReviewDetail,
} from "@/shared";
import { useFieldPlan } from "../../hooks/use-field-plans";
import { FacilityActivityDetailsPage } from "./FacilityActivityDetailsPage";

const initialAuth = useAuthStore.getState();

const DETAIL: FacilityReviewDetail = {
  facility: {
    id: "af1",
    facilityName: "PHC One",
    projectName: "Project X",
    status: "SUBMITTED_BY_SUPERVISOR",
    canAct: false,
    isRectificationSite: false,
  },
  auditTrail: [],
  latestAction: "SUBMIT_REPORT_A",
  workflowDocuments: [{ documentType: "PANEL-IMAGE", fileStoreId: "f1" }],
};

function mockDetail(state: Record<string, unknown>) {
  vi.mocked(useActivityFacilityDetail).mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useActivityFacilityDetail>);
}

beforeEach(() => {
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  vi.mocked(useFieldPlan).mockReturnValue({
    data: { id: "f1", name: "IN-INS-2026-64", activityCodes: [], districtCodes: [], blockCodes: [] },
  } as unknown as ReturnType<typeof useFieldPlan>);
  vi.mocked(useFacilityAssets).mockReturnValue({
    data: [{ assetType: "PANEL", count: 1, items: [] }],
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useFacilityAssets>);
  vi.mocked(useInstallationImageCriteria).mockReturnValue({
    data: [],
    isPending: false,
  } as unknown as ReturnType<typeof useInstallationImageCriteria>);
  vi.mocked(useDownloadInstallationReport).mockReturnValue({
    mutate: vi.fn(),
    isPending: false,
  } as unknown as ReturnType<typeof useDownloadInstallationReport>);
  mockDetail({ data: DETAIL });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("FacilityActivityDetailsPage", () => {
  it("shows the installation, its field plan in the breadcrumbs, and its report's sections", () => {
    render(<FacilityActivityDetailsPage />);

    expect(screen.getByRole("heading", { name: "PHC One" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "IN-INS-2026-64" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/field-plans\/f1\/facilities$/),
    );
    expect(screen.getByRole("button", { name: "PANEL" })).toBeInTheDocument();
    expect(useActivityFacilityDetail).toHaveBeenCalledWith("af1", { enabled: true });
    expect(useFacilityAssets).toHaveBeenCalledWith("af1", { enabled: true });
  });

  it("is read only: no rejection reasons and no decision", () => {
    render(<FacilityActivityDetailsPage />);

    expect(screen.queryByRole("button", { name: /rejection reason/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reject/i })).not.toBeInTheDocument();
  });

  it("loads a section's documents once it is opened", async () => {
    const user = userEvent.setup();
    render(<FacilityActivityDetailsPage />);

    await user.click(screen.getByRole("button", { name: "PANEL" }));

    expect(vi.mocked(useSectionDocuments).mock.lastCall).toEqual([DETAIL, ["PANEL"]]);
  });

  it("says when the installation isn't found", () => {
    mockDetail({ data: null });

    render(<FacilityActivityDetailsPage />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<FacilityActivityDetailsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
