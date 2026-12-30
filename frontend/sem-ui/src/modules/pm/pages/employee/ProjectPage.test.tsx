import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  saveFile: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ projectId: "p1" }),
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-project", () => ({ useProject: vi.fn() }));
vi.mock("../../hooks/use-project-plans", () => ({ useProjectPlans: vi.fn() }));
vi.mock("../../hooks/use-download-project-reports", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../hooks/use-download-project-reports")>()),
  useDownloadProjectReports: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, saveFile, useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { useDownloadProjectReports } from "../../hooks/use-download-project-reports";
import { useProject } from "../../hooks/use-project";
import { useProjectPlans } from "../../hooks/use-project-plans";
import type { ProjectDetail } from "../../types/project";
import { ProjectPage } from "./ProjectPage";

const initialAuth = useAuthStore.getState();
const mutate = vi.fn();

const PROJECT: ProjectDetail = {
  id: "p1",
  name: "JUS-87655-26-44",
  projectType: "Model Health Centre",
  status: "SCHEDULED",
  isDraft: false,
  startDate: "27 November 2026",
  endDate: "11 November 2044",
  stateCode: "BR",
  districtsCount: 1,
  blocksCount: 2,
  justificationCode: "J-1",
};

function mockProject(project: ProjectDetail | null) {
  vi.mocked(useProject).mockReturnValue({
    data: project,
    isLoading: false,
    isError: false,
  } as unknown as ReturnType<typeof useProject>);
}

beforeEach(() => {
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockProject(PROJECT);
  vi.mocked(useProjectPlans).mockImplementation(
    (kind) =>
      ({
        data:
          kind === "field"
            ? {
                plans: [
                  {
                    id: "f1",
                    name: "IN-INS-2026-64",
                    activities: [{ name: "Installation" }],
                    startDate: "27 November 2026",
                    endDate: "27 December 2026",
                    status: "DRAFT",
                  },
                ],
                totalCount: 1,
              }
            : { plans: [], totalCount: 0 },
        isLoading: false,
        isError: false,
      }) as unknown as ReturnType<typeof useProjectPlans>,
  );
  vi.mocked(useDownloadProjectReports).mockReturnValue({
    mutate,
    isPending: false,
  } as unknown as ReturnType<typeof useDownloadProjectReports>);
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("ProjectPage", () => {
  it("shows the project's details under its name", () => {
    render(<ProjectPage />);

    expect(screen.getByRole("heading", { name: "JUS-87655-26-44" })).toBeInTheDocument();
    const details = screen.getByRole("heading", { name: "Project Details" }).closest("section")!;
    expect(within(details).getByText("Model Health Centre")).toBeInTheDocument();
    expect(within(details).getByText("27 November 2026 - 11 November 2044")).toBeInTheDocument();
    expect(within(details).getByText("2 selected")).toBeInTheDocument();
    expect(within(details).getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/project\/p1\/details$/),
    );
  });

  it("lists assessment plans, field plans and AMCs, each with its own Add", () => {
    render(<ProjectPage />);

    const field = screen.getByRole("region", { name: "Field Plans" });
    // The table and the phone cards both render; CSS shows one per screen width.
    const table = within(field).getByRole("table");
    expect(within(table).getByRole("link", { name: "IN-INS-2026-64" })).toBeInTheDocument();
    expect(within(table).getByText("Installation")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Assessment Plans" })).getByText("No assessment plans yet")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "AMCs" })).getByText("No AMCs yet")).toBeInTheDocument();
    expect(useProjectPlans).toHaveBeenCalledWith("amc", "p1", { pageOffset: 0, pageSize: 10 });
  });

  it("shows the intro before creating, then opens the create page", async () => {
    const user = userEvent.setup();
    render(<ProjectPage />);

    await user.click(screen.getByRole("button", { name: "Add Field Plan" }));
    expect(screen.getByRole("dialog", { name: "Before creating a field plan" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Proceed" }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: expect.stringMatching(/\/employee\/pm\/project\/p1\/field-plan\/create$/) });
  });

  it("can't add plans while the project is a draft", () => {
    mockProject({ ...PROJECT, status: "DRAFT", isDraft: true });

    render(<ProjectPage />);

    for (const name of ["Add Assessment Plan", "Add Field Plan", "Add AMC"]) {
      expect(screen.getByRole("button", { name })).toBeDisabled();
    }
  });

  it("downloads the project's reports, or warns when there are none", async () => {
    const user = userEvent.setup();
    const warning = vi.spyOn(toast, "warning");
    render(<ProjectPage />);

    await user.click(screen.getByRole("button", { name: "Download Reports" }));
    const [projectId, handlers] = mutate.mock.calls[0] as [string, { onSuccess: (zip: Blob | null) => void }];
    expect(projectId).toBe("p1");

    handlers.onSuccess(null);
    expect(warning).toHaveBeenCalledWith("No approved installation reports are available for this project.");

    const zip = new Blob(["zip"]);
    handlers.onSuccess(zip);
    expect(saveFile).toHaveBeenCalledWith(zip, "Installation_Reports_p1.zip");
  });

  it("says so when there is no such project", () => {
    mockProject(null);

    render(<ProjectPage />);

    expect(screen.getByText("Project not found")).toBeInTheDocument();
  });
});
