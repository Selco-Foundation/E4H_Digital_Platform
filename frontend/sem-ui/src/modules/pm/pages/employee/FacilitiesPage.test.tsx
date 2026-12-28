import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AssessmentFilterCategory } from "../../components/assessment-details/AssessmentFilterPopover";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: Record<string, unknown> = { pageOffset: 0 };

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
  useSearch: () => mockSearch,
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
// The popover itself is tested with the assessment list; here only what the page hands it matters.
vi.mock("../../components/assessment-details/AssessmentFilterPopover", () => ({
  AssessmentFilterPopover: (props: PopoverProps) => {
    popover = props;
    return <button type="button">Filters</button>;
  },
}));
vi.mock("../../hooks/use-facilities", () => ({ useFacilities: vi.fn() }));
vi.mock("../../hooks/use-project-wizard", () => ({ useWizardBoundaries: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useFacilities } from "../../hooks/use-facilities";
import { useWizardBoundaries } from "../../hooks/use-project-wizard";
import type { FacilityListResult } from "../../types/facility-registry";
import { FacilitiesPage } from "./FacilitiesPage";

const initialAuth = useAuthStore.getState();

function mockFacilities(data: FacilityListResult | undefined, state: { isPending?: boolean; isError?: boolean } = {}) {
  vi.mocked(useFacilities).mockReturnValue({
    data,
    isPending: state.isPending ?? false,
    isError: state.isError ?? false,
  } as unknown as ReturnType<typeof useFacilities>);
}

function navigatedSearch(prev: object = { pageOffset: 0 }) {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as { search: (value: object) => object };
  return search(prev);
}

function category(key: string) {
  return popover.categories.find((item) => item.key === key)!;
}

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  vi.mocked(useWizardBoundaries).mockReturnValue({
    data: {
      states: [
        { code: "TN", parentCode: "" },
        { code: "KA", parentCode: "" },
      ],
      districts: [
        { code: "KA_BLR", parentCode: "KA" },
        { code: "TN_CHN", parentCode: "TN" },
      ],
      blocks: [{ code: "KA_BLR_ANK", parentCode: "KA_BLR" }],
      facilities: [{ code: "F_ANK", parentCode: "KA_BLR_ANK" }],
    },
  } as unknown as ReturnType<typeof useWizardBoundaries>);
  mockFacilities({
    facilities: [
      {
        id: "FAC/2026/53308",
        facilityName: "PHC Hosur",
        state: "KA",
        district: "KA_BLR",
        block: "KA_BLR_ANK",
        pocName: "Ravi",
      },
    ],
    totalCount: 15,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("FacilitiesPage", () => {
  it("lists the facilities, each opening its details", () => {
    render(<FacilitiesPage />);

    expect(screen.getByRole("heading", { name: "Facilities" })).toBeInTheDocument();
    // The table and the phone cards both render; CSS shows one per screen width.
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Facility ID",
      "Health Facility",
      "State",
      "District",
      "Block",
      "PoC Name",
    ]);
    expect(within(table).getByRole("link", { name: "PHC Hosur" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/facilities\/FAC%2F2026%2F53308\/details$/),
    );
    const row = within(table).getAllByRole("row")[1];
    for (const text of ["FAC/2026/53308", "KA", "KA_BLR", "KA_BLR_ANK", "Ravi"]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
  });

  it("offers the states by name and each lower level only under the picks above it", () => {
    render(<FacilitiesPage />);

    expect(category("state").options.map((option) => option.code)).toEqual(["KA", "TN"]);
    expect(category("district").options).toEqual([]);
    expect(category("district").emptyHint).toBe("Select a state first");
    expect(category("block").emptyHint).toBe("Select a district first");
    expect(category("facility").emptyHint).toBe("Select a block first");
  });

  it("searches with the URL's places, text and page", () => {
    mockSearch = { search: "PHC", pageOffset: 10, state: ["KA"], district: ["KA_BLR"] };

    render(<FacilitiesPage />);

    expect(useFacilities).toHaveBeenCalledWith({
      filters: { state: ["KA"], district: ["KA_BLR"], block: [], facility: [] },
      searchText: "PHC",
      pageOffset: 10,
      pageSize: 10,
    });
    expect(category("district").options).toEqual([{ code: "KA_BLR", label: "KA_BLR" }]);
    expect(category("district").emptyHint).toBeUndefined();
    expect(category("block").options).toEqual([{ code: "KA_BLR_ANK", label: "KA_BLR_ANK" }]);
  });

  it("drops the picks under a removed state and goes back to the first page", () => {
    mockSearch = { pageOffset: 20, state: ["KA", "TN"], district: ["KA_BLR", "TN_CHN"] };

    render(<FacilitiesPage />);
    popover.onChange("state", ["TN"]);

    expect(navigatedSearch(mockSearch)).toEqual({
      pageOffset: 0,
      state: ["TN"],
      district: ["TN_CHN"],
      block: undefined,
      facility: undefined,
    });
  });

  it("clears every place but keeps the search", () => {
    mockSearch = { search: "PHC", pageOffset: 10, block: ["KA_BLR_ANK"] };

    render(<FacilitiesPage />);
    fireEvent.click(screen.getByRole("button", { name: "clear all filters" }));

    expect(navigatedSearch(mockSearch)).toEqual({
      search: "PHC",
      pageOffset: 0,
      state: undefined,
      district: undefined,
      block: undefined,
      facility: undefined,
    });
  });

  it("moves to the next page in the URL", () => {
    render(<FacilitiesPage />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(navigatedSearch()).toEqual({ pageOffset: 10 });
  });

  it("says when no facility matches, and when the search fails", () => {
    mockFacilities({ facilities: [], totalCount: 0 });
    const { unmount } = render(<FacilitiesPage />);
    expect(screen.getByText("No facilities found")).toBeInTheDocument();
    unmount();

    mockFacilities(undefined, { isError: true });
    render(<FacilitiesPage />);
    expect(screen.getByText("Unable to load results")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<FacilitiesPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
