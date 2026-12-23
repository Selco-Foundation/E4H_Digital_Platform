import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: Record<string, unknown> = { pageOffset: 0 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  useBoundary: vi.fn(),
  useActivityFacilities: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ fieldPlanId: "f1" }),
  useSearch: () => mockSearch,
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-field-plans", () => ({ useFieldPlan: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useActivityFacilities, useAuthStore, useBoundary } from "@/shared";
import { useFieldPlan } from "../../hooks/use-field-plans";
import { FieldPlanFacilitiesPage } from "./FieldPlanFacilitiesPage";

const initialAuth = useAuthStore.getState();

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  vi.mocked(useFieldPlan).mockReturnValue({
    data: {
      id: "f1",
      name: "IN-INS-2026-64",
      activityCodes: ["INS"],
      stateCode: "BR",
      districtCodes: ["D1"],
      blockCodes: ["B1"],
    },
    isLoading: false,
    isSuccess: true,
    isError: false,
  } as unknown as ReturnType<typeof useFieldPlan>);
  vi.mocked(useBoundary).mockReturnValue({
    data: {
      districts: [
        { code: "D1", parentCode: "BR" },
        { code: "D2", parentCode: "BR" },
      ],
      blocks: [
        { code: "B1", parentCode: "D1" },
        { code: "B2", parentCode: "D1" },
      ],
    },
  } as unknown as ReturnType<typeof useBoundary>);
  vi.mocked(useActivityFacilities).mockReturnValue({
    data: {
      facilities: [
        {
          id: "af1",
          facilityName: "PHC One",
          status: "SUBMITTED_BY_SUPERVISOR",
          district: "D1",
          block: "B1",
          assignedTo: "Vendor A",
          activityType: "Installation",
          isRectificationSite: true,
          canAct: false,
        },
      ],
      totalCount: 1,
    },
    isPending: false,
    isError: false,
  } as unknown as ReturnType<typeof useActivityFacilities>);
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("FieldPlanFacilitiesPage", () => {
  it("lists the plan's installations with their activity type, each opening its details", () => {
    render(<FieldPlanFacilitiesPage />);

    expect(screen.getByRole("heading", { name: "IN-INS-2026-64" })).toBeInTheDocument();
    const table = screen.getByRole("table");
    expect(within(table).getByRole("link", { name: "PHC One" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/field-plans\/f1\/facilities\/af1\/details$/),
    );
    expect(within(table).getByText("Installation")).toBeInTheDocument();
    expect(within(table).getByText("Rectification")).toBeInTheDocument();
    // Read only: no checkboxes and no approve button.
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();
  });

  it("searches the plan's activities with the URL's filters, a district standing for its blocks", () => {
    mockSearch = { search: "PHC", pageOffset: 10, district: ["D1"], status: ["PENDING_INSTALLATION"] };

    render(<FieldPlanFacilitiesPage />);

    expect(useActivityFacilities).toHaveBeenCalledWith({
      fieldPlanId: "f1",
      activityCodes: ["INS"],
      // B2 is in D1 but not in the plan.
      boundaryCodes: ["B1"],
      statuses: ["ASSIGNED_TO_FIELD_SUPERVISOR", "ASSIGNED_TO_FIELD_STAFF"],
      searchText: "PHC",
      pageOffset: 10,
      pageSize: 10,
      enabled: true,
    });
  });

  it("says when no installation matches", () => {
    vi.mocked(useActivityFacilities).mockReturnValue({
      data: { facilities: [], totalCount: 0 },
      isPending: false,
      isError: false,
    } as unknown as ReturnType<typeof useActivityFacilities>);

    render(<FieldPlanFacilitiesPage />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<FieldPlanFacilitiesPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
