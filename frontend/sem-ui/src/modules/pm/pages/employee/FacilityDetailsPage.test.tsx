import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssessmentFilterCategory } from "../../components/assessment-details/AssessmentFilterPopover";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: Record<string, unknown> = {};

interface PopoverProps {
  categories: AssessmentFilterCategory<string>[];
  filters: Record<string, string[]>;
  onChange: (key: string, codes: string[]) => void;
}
let popover: PopoverProps;

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ facilityId: "FAC/2026/1" }),
  useSearch: () => mockSearch,
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
// The popover itself is tested with the assessment list; here only what the tabs hand it matters.
vi.mock("../../components/assessment-details/AssessmentFilterPopover", () => ({
  AssessmentFilterPopover: (props: PopoverProps) => {
    popover = props;
    return <button type="button">Filters</button>;
  },
}));
vi.mock("../../hooks/use-facility-details", () => ({
  useFacilityDetail: vi.fn(),
  useFacilityActivities: vi.fn(),
  useFacilityRegistryAssets: vi.fn(),
  useAssetTypes: vi.fn(),
  useFacilityAmcs: vi.fn(),
}));
vi.mock("../../hooks/use-field-plan-wizard", () => ({ useActivityMasters: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import {
  useAssetTypes,
  useFacilityActivities,
  useFacilityAmcs,
  useFacilityDetail,
  useFacilityRegistryAssets,
} from "../../hooks/use-facility-details";
import { useActivityMasters } from "../../hooks/use-field-plan-wizard";
import type { FacilityAssetItem, FacilityDetail } from "../../types/facility-details";
import { FacilityDetailsPage } from "./FacilityDetailsPage";

const initialAuth = useAuthStore.getState();

const facility: FacilityDetail = {
  id: "FAC/2026/1",
  facilityName: "PHC Hosur",
  categoryCode: "HEALTH",
  categoryName: "Health",
  typeName: "Primary Health Centre",
  solarDesignName: "Grid Tied",
  pocName: "Ravi",
  pocUsername: "ravi01",
  pocPhone: "9999999999",
  pocEmail: "-",
  hfrId: "HFR1",
  ninId: "NIN1",
  latitude: "12.9",
  longitude: "77.6",
  state: "KA",
  district: "KA_BLR",
  block: "KA_BLR_ANK",
};

const assets: FacilityAssetItem[] = [
  {
    assetId: "a1",
    assetType: "BATTERY",
    serialNumber: "B-1",
    installationDate: "05 January 2026",
    isOperational: true,
    brand: "Exide",
    modelNumber: "M1",
    capacity: "150 Ah",
    voltage: "12 V",
  },
  {
    assetId: "a2",
    assetType: "PANEL",
    serialNumber: "P-1",
    installationDate: "05 January 2026",
    isOperational: false,
    brand: "Tata",
    modelNumber: "M2",
    capacity: "500 W",
    voltage: "",
  },
];

function mockQuery<T extends (...args: never[]) => unknown>(hook: T, data: unknown, state: Record<string, boolean> = {}) {
  vi.mocked(hook).mockReturnValue({ data, isPending: false, isError: false, ...state } as ReturnType<T>);
}

beforeEach(() => {
  mockSearch = {};
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockQuery(useFacilityDetail, facility);
  mockQuery(useActivityMasters, [
    { code: "INSTALLATION", name: "Installation", roles: [] },
    { code: "ASSESSMENT", name: "Assessment", roles: [] },
    { code: "AMC", name: "AMC", roles: [] },
  ]);
  mockQuery(useFacilityActivities, {
    activities: [
      {
        id: "af1",
        activityType: "INSTALLATION",
        isAssessment: false,
        isRectificationSite: true,
        projectId: "p1",
        projectName: "Project One",
        fieldPlanId: "fp1",
        fieldPlanName: "Plan One",
        startDate: "05 January 2026",
        endDate: "-",
      },
      {
        id: "af2",
        activityType: "ASSESSMENT",
        isAssessment: true,
        isRectificationSite: false,
        projectId: "p1",
        projectName: "Project One",
        fieldPlanId: "ap1",
        fieldPlanName: "Assessment One",
        startDate: "-",
        endDate: "09 March 2026",
      },
    ],
    totalCount: 2,
  });
  mockQuery(useFacilityRegistryAssets, assets);
  mockQuery(useAssetTypes, [
    { code: "PANEL", name: "Solar Panel" },
    { code: "BATTERY", name: "Battery" },
  ]);
  mockQuery(useFacilityAmcs, {
    amcs: [
      {
        id: "c1",
        projectName: "Project One",
        startDate: "05 January 2026",
        vendorName: "Solar Co",
        durationMonths: "12",
        visitFrequencyMonths: "3",
        visits: "1/4",
        status: "ACTIVE",
        assetSerialNumbers: ["P-1"],
      },
    ],
    totalCount: 1,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

function navigatedSearch(prev: object = {}) {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as { search: (value: object) => object };
  return search(prev);
}

describe("FacilityDetailsPage", () => {
  it("names the facility and shows a health facility's facts with its HFR and NIN ids, not the PoC username", () => {
    render(<FacilityDetailsPage />);

    expect(screen.getByRole("heading", { name: "PHC Hosur" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Facilities" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/facilities$/),
    );
    for (const text of ["Primary Health Centre", "Grid Tied", "HFR1", "NIN1", "12.9", "KA_BLR_ANK"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.queryByText("ravi01")).not.toBeInTheDocument();
  });

  it("shows the PoC username instead of HFR and NIN ids for another category", () => {
    mockQuery(useFacilityDetail, { ...facility, categoryCode: "SCHOOL" });

    render(<FacilityDetailsPage />);

    expect(screen.getByText("ravi01")).toBeInTheDocument();
    expect(screen.queryByText("HFR1")).not.toBeInTheDocument();
  });

  it("opens on the activities, each opening its report, with every activity type but AMC to filter by", () => {
    render(<FacilityDetailsPage />);

    expect(screen.getByRole("tab", { name: "Activity" })).toHaveAttribute("aria-selected", "true");
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Activity Type",
      "Project ID",
      "Activity ID",
      "Activity Start Date",
      "Activity End Date",
      "Activity Report",
    ]);
    const [installation, assessment] = within(table).getAllByRole("link", { name: "View Reports" });
    expect(installation).toHaveAttribute("href", expect.stringMatching(/\/employee\/pm\/field-plans\/fp1\/facilities\/af1\/details$/));
    expect(assessment).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/project\/p1\/assessment\/ap1\/facilities\/af2\/details$/),
    );
    expect(within(table).getByText("Rectification")).toBeInTheDocument();
    expect(popover.categories[0].options.map((option) => option.code)).toEqual(["INSTALLATION", "ASSESSMENT"]);
  });

  it("searches the activities by the picked type from the first page", () => {
    render(<FacilityDetailsPage />);

    act(() => popover.onChange("activityCode", ["INSTALLATION"]));

    expect(useFacilityActivities).toHaveBeenLastCalledWith({
      facilityId: "FAC/2026/1",
      activityCodes: ["INSTALLATION"],
      pageOffset: 0,
      pageSize: 10,
    });
  });

  it("keeps the picked tab in the URL, leaving it out for Activity", async () => {
    const user = userEvent.setup();
    render(<FacilityDetailsPage />);

    await user.click(screen.getByRole("tab", { name: "AMC" }));

    expect(navigatedSearch()).toEqual({ tab: "amc" });
  });

  it("lists the assets, filters them on the page and shows a battery's specs with its voltage", async () => {
    const user = userEvent.setup();
    mockSearch = { tab: "asset" };

    render(<FacilityDetailsPage />);

    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByText("Solar Panel")).toBeInTheDocument();
    expect(within(table).getByText("Not Operational")).toBeInTheDocument();
    expect(popover.categories.find((category) => category.key === "serialNumber")!.options).toEqual([
      { code: "B-1", label: "B-1" },
      { code: "P-1", label: "P-1" },
    ]);

    act(() => popover.onChange("status", ["OPERATIONAL"]));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(2);

    await user.click(within(screen.getByRole("table")).getByRole("button", { name: "View Specs" }));
    const dialog = screen.getByRole("dialog", { name: "Asset Specs" });
    for (const text of ["Exide", "M1", "150 Ah", "12 V"]) {
      expect(within(dialog).getByText(text)).toBeInTheDocument();
    }
    // Nothing behind the open dialog is reachable until it closes.
    await user.click(within(dialog).getAllByRole("button", { name: "Close" }).at(-1)!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "clear all filters" }));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
  });

  it("lists the AMCs, each opening its visits", () => {
    mockSearch = { tab: "amc" };

    render(<FacilityDetailsPage />);

    const table = screen.getByRole("table");
    const row = within(table).getAllByRole("row")[1];
    for (const text of ["Solar Co", "1/4 Completed", "P-1"]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
    expect(within(row).getByRole("link", { name: "View Reports" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/amc-configurations\/c1\/visits$/),
    );
  });

  it("says when no facility has the id", () => {
    mockQuery(useFacilityDetail, null);

    render(<FacilityDetailsPage />);

    expect(screen.getByText("No facilities found")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<FacilityDetailsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
