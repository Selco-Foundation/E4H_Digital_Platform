import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { CreateProjectRouteSearch } from "../../routes";
import type { ProjectWizardRecord } from "../../types/project";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: CreateProjectRouteSearch = { step: 1 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearch,
  useRouter: () => ({ history: { back: vi.fn() } }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-project-wizard", async (importOriginal) => ({
  FacilityTemplateError: (await importOriginal<typeof import("../../hooks/use-project-wizard")>()).FacilityTemplateError,
  useProjectRecord: vi.fn(),
  useProjectTypes: vi.fn(),
  useWizardBoundaries: vi.fn(),
  useSaveProject: vi.fn(),
  useScheduleProject: vi.fn(),
  useDownloadFacilityTemplate: vi.fn(),
  useUploadFacilityData: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import {
  useDownloadFacilityTemplate,
  useProjectRecord,
  useProjectTypes,
  useSaveProject,
  useScheduleProject,
  useUploadFacilityData,
  useWizardBoundaries,
} from "../../hooks/use-project-wizard";
import { CreateProjectPage } from "./CreateProjectPage";

const initialAuth = useAuthStore.getState();

const draft: ProjectWizardRecord = {
  project: {
    id: "p1",
    name: "PRJ-2026-01",
    projectType: "Solar",
    startDate: Date.UTC(2026, 0, 5),
    endDate: Date.UTC(2026, 11, 31),
    address: { boundaryType: "State", boundary: "BR" },
    additionalDetails: {
      justificationCode: "JUS-12345",
      geographyDetails: {
        state: { code: "BR", name: "Bihar" },
        districts: [{ code: "PATNA", stateCode: "BR", name: "Boundary_PATNA" }],
        blocks: [{ code: "PATNA_B1", districtCode: "PATNA", stateCode: "BR", name: "Boundary_PATNA_B1" }],
      },
    },
  },
};

const mutation = (mutateAsync: Mock = vi.fn()) => ({ mutateAsync, isPending: false }) as never;
let save: Mock;
let schedule: Mock;
let upload: Mock;

function withRecord(record: ProjectWizardRecord | null) {
  vi.mocked(useProjectRecord).mockReturnValue({ data: record, isLoading: false, isError: false } as never);
}

function lastSearch() {
  return (mockNavigate.mock.calls.at(-1)![0] as { search: CreateProjectRouteSearch }).search;
}

beforeEach(() => {
  mockSearch = { step: 1 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withRecord(null);
  vi.mocked(useProjectTypes).mockReturnValue({ data: [{ code: "Solar", name: "Solar" }], isLoading: false } as never);
  vi.mocked(useWizardBoundaries).mockReturnValue({
    data: {
      states: [{ code: "BR", parentCode: "IN" }],
      districts: [{ code: "PATNA", parentCode: "BR" }],
      blocks: [{ code: "PATNA_B1", parentCode: "PATNA" }],
    },
    isLoading: false,
  } as never);
  save = vi.fn();
  schedule = vi.fn();
  upload = vi.fn();
  vi.mocked(useSaveProject).mockReturnValue(mutation(save));
  vi.mocked(useScheduleProject).mockReturnValue(mutation(schedule));
  vi.mocked(useUploadFacilityData).mockReturnValue(mutation(upload));
  vi.mocked(useDownloadFacilityTemplate).mockReturnValue(mutation());
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  mockNavigate.mockClear();
  vi.clearAllMocks();
});

const nextButton = () => screen.getByRole("button", { name: "Next" });
const submitButton = () => screen.getByRole("button", { name: "Submit" });

describe("CreateProjectPage", () => {
  it("starts a new project on its details, with Next held until they are complete", () => {
    render(<CreateProjectPage />);

    expect(screen.getAllByText("Create Project").length).toBeGreaterThan(0);
    expect(screen.getByText("Step 1 of 3 · Project Details")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("flags a justification code in the wrong form once the field is left", async () => {
    render(<CreateProjectPage />);
    const code = screen.getByRole("textbox", { name: /Justification Code/ });

    await userEvent.type(code, "jus-123");
    fireEvent.blur(code);

    expect(code).toHaveValue("JUS-123");
    expect(screen.getByText("Enter a code like JUS-12345 or SFJ-12345-1")).toBeInTheDocument();
  });

  it("sends a reload of an unsaved project back to its details", () => {
    mockSearch = { step: 2 };
    render(<CreateProjectPage />);

    expect(lastSearch()).toEqual({ projectId: undefined, step: 1 });
  });

  it("opens a saved draft with its details filled in and its type and code fixed", async () => {
    mockSearch = { projectId: "p1", step: 1 };
    withRecord(draft);
    render(<CreateProjectPage />);

    expect(screen.getByRole("textbox", { name: /Justification Code/ })).toHaveValue("JUS-12345");
    expect(screen.getByRole("textbox", { name: /Justification Code/ })).toBeDisabled();
    await waitFor(() => expect(nextButton()).toBeEnabled());
    await userEvent.click(nextButton());
    expect(lastSearch()).toEqual({ projectId: "p1", step: 2 });
  });

  it("goes on from an unchanged geography without saving", async () => {
    mockSearch = { projectId: "p1", step: 2 };
    withRecord(draft);
    render(<CreateProjectPage />);

    await waitFor(() => expect(nextButton()).toBeEnabled());
    await userEvent.click(nextButton());

    expect(save).not.toHaveBeenCalled();
    expect(lastSearch()).toEqual({ projectId: "p1", step: 3 });
  });

  it("saves a changed geography as an update before going on", async () => {
    mockSearch = { projectId: "p1", step: 2 };
    const geographyDetails = draft.project.additionalDetails!.geographyDetails!;
    withRecord({
      project: {
        ...draft.project,
        additionalDetails: {
          ...draft.project.additionalDetails,
          geographyDetails: {
            ...geographyDetails,
            blocks: [
              ...geographyDetails.blocks!,
              { code: "PATNA_B2", districtCode: "PATNA", stateCode: "BR", name: "Boundary_PATNA_B2" },
            ],
          },
        },
      },
    });
    save.mockResolvedValue({ id: "p1" });
    render(<CreateProjectPage />);

    await userEvent.click(await screen.findByRole("button", { name: "Remove PATNA_B2" }));
    await userEvent.click(nextButton());

    expect(save).toHaveBeenCalledTimes(1);
    const request = save.mock.calls[0][0];
    expect(request).toMatchObject({ apiOperation: "UPDATE", isCascadingProjectDateUpdate: true });
    expect(request.Projects[0].additionalDetails.geographyDetails.blocks).toEqual([geographyDetails.blocks![0]]);
    await waitFor(() => expect(lastSearch()).toEqual({ projectId: "p1", step: 3 }));
  });

  it("holds Submit on a draft until its facility data is in, then asks before scheduling it", async () => {
    mockSearch = { projectId: "p1", step: 3 };
    withRecord(draft);
    upload.mockResolvedValue({ name: "done.xlsx", data: new Blob(["x"]), errorCount: 0 });
    schedule.mockResolvedValue({});
    render(<CreateProjectPage />);

    expect(submitButton()).toBeDisabled();
    await userEvent.upload(screen.getByTestId("facility-data-input"), new File(["rows"], "filled.xlsx"));
    expect(upload).toHaveBeenCalledWith({ file: expect.any(File), projectId: "p1" });
    expect(await screen.findByText("done.xlsx")).toBeInTheDocument();

    await userEvent.click(submitButton());
    expect(await screen.findByText(/It cannot go back to draft/)).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Submit" }).at(-1)!);

    expect(schedule).toHaveBeenCalledWith("p1");
    const dialog = await screen.findByRole("alertdialog", { name: "Project Created" });
    expect(dialog).toHaveTextContent("Project Name PRJ-2026-01");
    expect(screen.getByRole("button", { name: "Manage Project" })).toBeInTheDocument();
  });

  it("shows how many rows failed and keeps Submit held", async () => {
    mockSearch = { projectId: "p1", step: 3 };
    withRecord(draft);
    upload.mockResolvedValue({ name: "filled.xlsx", data: new Blob(["x"]), errorCount: 3 });
    render(<CreateProjectPage />);

    await userEvent.upload(screen.getByTestId("facility-data-input"), new File(["rows"], "filled.xlsx"));

    expect(await screen.findByText(/3 health facilities failed validation/)).toBeInTheDocument();
    expect(submitButton()).toBeDisabled();
  });

  it("warns before leaving the facility data step with a file on it", async () => {
    mockSearch = { projectId: "p1", step: 3 };
    withRecord(draft);
    upload.mockResolvedValue({ name: "filled.xlsx", data: new Blob(["x"]), errorCount: 3 });
    render(<CreateProjectPage />);
    await userEvent.upload(screen.getByTestId("facility-data-input"), new File(["rows"], "filled.xlsx"));
    await screen.findByText("filled.xlsx");

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await userEvent.click(await screen.findByRole("button", { name: "Continue" }));

    expect(lastSearch()).toEqual({ projectId: "p1", step: 2 });
  });

  it("finishes a scheduled project's edit without scheduling it again", async () => {
    mockSearch = { projectId: "p1", step: 3 };
    withRecord({ ...draft, status: "SCHEDULED" });
    render(<CreateProjectPage />);

    expect(screen.getAllByText("Edit Project").length).toBeGreaterThan(0);
    await userEvent.click(submitButton());

    expect(schedule).not.toHaveBeenCalled();
    expect(await screen.findByRole("alertdialog", { name: "Project Updated" })).toBeInTheDocument();
  });
});
