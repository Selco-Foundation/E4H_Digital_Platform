import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockMutate = vi.fn();

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  useDownloadInstallationReport: () => ({ mutate: mockMutate, isPending: false }),
}));
vi.mock("@tanstack/react-router", () => ({
  useParams: () => ({ configurationId: "c1", visitId: "v1" }),
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-amc-configurations", () => ({ useAmcConfigurationItem: vi.fn() }));
vi.mock("../../hooks/use-amc-visit-details", () => ({
  useAmcVisitView: vi.fn(),
  useAmcFormConfig: vi.fn(),
  useAmcVisitImages: vi.fn(),
  useAmcVisitReportFile: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useAmcConfigurationItem } from "../../hooks/use-amc-configurations";
import {
  useAmcFormConfig,
  useAmcVisitImages,
  useAmcVisitReportFile,
  useAmcVisitView,
} from "../../hooks/use-amc-visit-details";
import type { AmcVisitView } from "../../types/amc-visit";
import { AmcVisitDetailsPage } from "./AmcVisitDetailsPage";

const initialAuth = useAuthStore.getState();

const VIEW: AmcVisitView = {
  detail: {
    id: "v1",
    facilityName: "PHC Hosur",
    facilityType: "PHC",
    state: "KA",
    district: "KA_BLR",
    block: "KA_BLR_ANK",
    status: "APPROVED",
    amcNumber: "2/5",
    completedAmcNumbers: "1",
    lapsedAmcNumbers: "-",
  },
  auditTrail: [
    { id: "p2", status: "APPROVED", date: "06/12/2026", reasons: [] },
    { id: "p1", status: "REJECTED", date: "05/12/2026", reasons: [{ reason: "Blurry photo", comment: "Retake" }] },
  ],
  responses: { panelsClean: true },
  imageFileStoreIds: ["img1"],
  reportFileStoreId: "pdf1",
};

function query<T>(data: T, state: { isLoading?: boolean; isError?: boolean } = {}) {
  return {
    data,
    isLoading: state.isLoading ?? false,
    isError: state.isError ?? false,
    isSuccess: !state.isLoading && !state.isError,
    refetch: vi.fn(),
  };
}

function mockView(view: AmcVisitView | null, state: { isLoading?: boolean; isError?: boolean } = {}) {
  vi.mocked(useAmcVisitView).mockReturnValue(query(view, state) as unknown as ReturnType<typeof useAmcVisitView>);
}

beforeEach(() => {
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  vi.mocked(useAmcConfigurationItem).mockReturnValue(
    query({ id: "c1", facilityName: "PHC Hosur AMC" }) as unknown as ReturnType<typeof useAmcConfigurationItem>,
  );
  mockView(VIEW);
  vi.mocked(useAmcFormConfig).mockReturnValue(
    query({
      children: [{ sectionName: "AMC_PANELS", properties: [{ field: "panelsClean", label: "Panels cleaned" }] }],
    }) as unknown as ReturnType<typeof useAmcFormConfig>,
  );
  vi.mocked(useAmcVisitImages).mockReturnValue(
    query(["https://files/img1"]) as unknown as ReturnType<typeof useAmcVisitImages>,
  );
  vi.mocked(useAmcVisitReportFile).mockReturnValue(
    query({ url: "https://files/form.pdf", name: "form.pdf", fileType: "pdf", size: "2 KB" }) as unknown as ReturnType<
      typeof useAmcVisitReportFile
    >,
  );
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("AmcVisitDetailsPage", () => {
  it("names the facility, links back to the AMCs and its visits, and shows the visit's facts", () => {
    render(<AmcVisitDetailsPage />);

    expect(screen.getByRole("heading", { name: "PHC Hosur" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AMCs" })).toHaveAttribute("href", expect.stringMatching(/\/amc-configurations$/));
    expect(screen.getByRole("link", { name: "PHC Hosur AMC" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/amc-configurations\/c1\/visits$/),
    );
    for (const [label, value] of [
      ["State", "KA"],
      ["District", "KA_BLR"],
      ["Block", "KA_BLR_ANK"],
      ["Health Facility Type", "PHC"],
      ["AMC Number", "2/5"],
      ["Completed AMC Numbers", "1"],
      ["Lapsed AMC Numbers", "-"],
    ]) {
      expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value);
    }
  });

  it("shows the visit's history, newest first, with the reasons given", () => {
    render(<AmcVisitDetailsPage />);

    const trail = screen.getByRole("heading", { name: "Audit Trail" }).closest("section")!;
    const steps = within(trail).getAllByRole("listitem");
    expect(steps[0]).toHaveTextContent("Approved");
    expect(steps[0]).toHaveTextContent("06/12/2026");
    expect(within(trail).getByText("Blurry photo")).toBeInTheDocument();
  });

  it("opens the visit report's answers by form section, with its photos fetched once opened", () => {
    render(<AmcVisitDetailsPage />);
    expect(useAmcVisitImages).toHaveBeenLastCalledWith(["img1"], false);

    fireEvent.click(screen.getByRole("button", { name: "Visit Report" }));

    expect(useAmcVisitImages).toHaveBeenLastCalledWith(["img1"], true);
    expect(screen.getByText("AMC_PANELS")).toBeInTheDocument();
    expect(screen.getByText("Panels cleaned").nextElementSibling).toHaveTextContent("Yes");
    expect(screen.getByRole("button", { name: "Visit Photos 1" })).toBeInTheDocument();
  });

  it("saves the installation form under the facility's name", () => {
    render(<AmcVisitDetailsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Installation Report" }));
    expect(screen.getByText("PHC Hosur.pdf")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Download PHC Hosur.pdf" }));

    expect(mockMutate).toHaveBeenCalledWith(
      { url: "https://files/form.pdf", filename: "PHC Hosur.pdf" },
      expect.anything(),
    );
  });

  it("leaves out the visit report before one is submitted, and shows NA for a missing form", () => {
    mockView({ ...VIEW, responses: null, reportFileStoreId: undefined });
    vi.mocked(useAmcVisitReportFile).mockReturnValue(
      query(undefined) as unknown as ReturnType<typeof useAmcVisitReportFile>,
    );

    render(<AmcVisitDetailsPage />);

    expect(screen.queryByRole("button", { name: "Visit Report" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Installation Report" }));
    expect(screen.getByText("NA")).toBeInTheDocument();
  });

  it("says when the visit doesn't exist or can't be loaded", () => {
    mockView(null);
    const { unmount } = render(<AmcVisitDetailsPage />);
    expect(screen.getByText("No visits found")).toBeInTheDocument();
    unmount();

    mockView(null, { isError: true });
    render(<AmcVisitDetailsPage />);
    expect(screen.getByText("Unable to load results")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<AmcVisitDetailsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
