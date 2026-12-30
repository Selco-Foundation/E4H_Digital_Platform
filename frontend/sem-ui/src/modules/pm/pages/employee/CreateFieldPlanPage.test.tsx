import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { CreateFieldPlanRouteSearch } from "../../routes";
import type { FieldPlan } from "../../types/field-plan";
import type { ProjectWizardRecord } from "../../types/project";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: CreateFieldPlanRouteSearch = { step: 1 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearch,
  useParams: () => ({ projectId: "p1" }),
  useRouter: () => ({ history: { back: vi.fn() } }),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-project-wizard", async (importOriginal) => ({
  FacilityTemplateError: (await importOriginal<typeof import("../../hooks/use-project-wizard")>()).FacilityTemplateError,
  usePmJurisdictionScope: vi.fn(),
  useProjectRecord: vi.fn(),
}));
vi.mock("../../hooks/use-field-plan-wizard", async (importOriginal) => ({
  MissingIccTemplateError: (await importOriginal<typeof import("../../hooks/use-field-plan-wizard")>())
    .MissingIccTemplateError,
  useFieldPlanRecord: vi.fn(),
  useActivityMasters: vi.fn(),
  useSystemTypes: vi.fn(),
  useSystemTypeCapacities: vi.fn(),
  useFieldPlanTemplates: vi.fn(),
  useAssignableUsers: vi.fn(),
  useActivityAssignments: vi.fn(),
  useSaveFieldPlan: vi.fn(),
  useDownloadFieldPlanTemplate: vi.fn(),
  useUploadFieldPlanFacilityData: vi.fn(),
  useDownloadIccTemplate: vi.fn(),
  useUploadIccTemplate: vi.fn(),
  useSaveActivityAssignments: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import {
  useActivityAssignments,
  useActivityMasters,
  useAssignableUsers,
  useDownloadFieldPlanTemplate,
  useDownloadIccTemplate,
  useFieldPlanRecord,
  useFieldPlanTemplates,
  useSaveActivityAssignments,
  useSaveFieldPlan,
  useSystemTypeCapacities,
  useSystemTypes,
  useUploadFieldPlanFacilityData,
  useUploadIccTemplate,
} from "../../hooks/use-field-plan-wizard";
import { usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import { CreateFieldPlanPage } from "./CreateFieldPlanPage";

const initialAuth = useAuthStore.getState();

const scheduledProject: ProjectWizardRecord = {
  status: "SCHEDULED",
  project: {
    id: "p1",
    name: "PRJ-2026-01",
    startDate: Date.UTC(2026, 0, 1),
    endDate: Date.UTC(2026, 11, 31),
    additionalDetails: {
      geographyDetails: {
        state: { code: "BR" },
        districts: [{ code: "PATNA", stateCode: "BR" }],
        blocks: [{ code: "PATNA_B1", districtCode: "PATNA" }],
      },
    },
  },
};

const draftPlan: FieldPlan = {
  id: "fp1",
  name: "FP-1",
  status: "DRAFT",
  startDate: Date.UTC(2026, 1, 1),
  endDate: Date.UTC(2026, 2, 1),
  geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
  activities: [{ code: "INS", name: "Installation" }],
};

const mutation = (mutateAsync: Mock = vi.fn()) => ({ mutateAsync, isPending: false }) as never;
let saveFieldPlan: Mock;
let saveAssignments: Mock;

function withProject(record: ProjectWizardRecord | null) {
  vi.mocked(useProjectRecord).mockReturnValue({ data: record, isLoading: false, isError: false } as never);
  vi.mocked(usePmJurisdictionScope).mockReturnValue({ areas: null, isLoading: false });
}

function withPlan(plan: FieldPlan | null) {
  vi.mocked(useFieldPlanRecord).mockReturnValue({ data: plan, isLoading: false, isError: false } as never);
}

function lastSearch() {
  return (mockNavigate.mock.calls.at(-1)![0] as { search: CreateFieldPlanRouteSearch }).search;
}

beforeEach(() => {
  mockSearch = { step: 1 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withProject(scheduledProject);
  withPlan(null);
  vi.mocked(useActivityMasters).mockReturnValue({
    data: [{ code: "INS", name: "Installation", roles: [{ code: "SUP", name: "Supervisor" }] }],
    isLoading: false,
  } as never);
  vi.mocked(useSystemTypes).mockReturnValue({ data: [{ code: "SPV", name: "Standalone SPV" }], isLoading: false } as never);
  vi.mocked(useSystemTypeCapacities).mockReturnValue({ data: [], isLoading: false } as never);
  vi.mocked(useFieldPlanTemplates).mockReturnValue({ data: [], isLoading: false } as never);
  vi.mocked(useAssignableUsers).mockReturnValue({
    data: {
      organisations: [{ id: "o1", name: "Vendor One" }],
      users: [{ uuid: "u9", name: "Asha", emailId: "a@x", organizationId: "o1", roleCodes: ["SUP"] }],
    },
    isSuccess: true,
  } as never);
  vi.mocked(useActivityAssignments).mockReturnValue({
    data: [
      {
        id: "a1",
        activityCode: "INS",
        activityId: "act-1",
        assignedTo: "u9",
        role: { code: "SUP", name: "Supervisor" },
        pocNumber: "PO1",
        startDate: Date.UTC(2026, 1, 1),
        endDate: Date.UTC(2026, 1, 10),
      },
    ],
    isSuccess: true,
    isFetching: false,
  } as never);
  saveFieldPlan = vi.fn().mockResolvedValue({ id: "fp1" });
  saveAssignments = vi.fn().mockResolvedValue(undefined);
  vi.mocked(useSaveFieldPlan).mockReturnValue(mutation(saveFieldPlan));
  vi.mocked(useSaveActivityAssignments).mockReturnValue(mutation(saveAssignments));
  vi.mocked(useDownloadFieldPlanTemplate).mockReturnValue(mutation());
  vi.mocked(useUploadFieldPlanFacilityData).mockReturnValue(mutation());
  vi.mocked(useDownloadIccTemplate).mockReturnValue(mutation());
  vi.mocked(useUploadIccTemplate).mockReturnValue(mutation());
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  mockNavigate.mockClear();
  vi.clearAllMocks();
});

const nextButton = () => screen.getByRole("button", { name: "Next" });

describe("CreateFieldPlanPage", () => {
  it("won't add a field plan to a project still in draft", () => {
    withProject({ ...scheduledProject, status: undefined });
    render(<CreateFieldPlanPage />);

    expect(screen.getByText("Submit the project before adding field plans to it.")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("starts a new plan on its details, with Next held until they are complete", () => {
    render(<CreateFieldPlanPage />);

    expect(screen.getAllByText("Create Field Plan").length).toBeGreaterThan(0);
    expect(screen.getByText("Step 1 of 4 · Field Plan Details")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("sends a reload of an unsaved plan back to its details", () => {
    mockSearch = { step: 3 };
    render(<CreateFieldPlanPage />);

    expect(lastSearch()).toEqual({ fieldPlanId: undefined, step: 1 });
  });

  it("moves on from unchanged details without saving them", async () => {
    mockSearch = { fieldPlanId: "fp1", step: 1 };
    withPlan(draftPlan);
    render(<CreateFieldPlanPage />);

    await waitFor(() => expect(nextButton()).toBeEnabled());
    fireEvent.click(nextButton());

    expect(saveFieldPlan).not.toHaveBeenCalled();
    expect(lastSearch()).toEqual({ fieldPlanId: "fp1", step: 2 });
  });

  it("needs facility data on the plan before the ICC step", () => {
    mockSearch = { fieldPlanId: "fp1", step: 2 };
    withPlan(draftPlan);
    const { unmount } = render(<CreateFieldPlanPage />);
    expect(nextButton()).toBeDisabled();
    unmount();

    vi.mocked(useSystemTypeCapacities).mockReturnValue({
      data: [{ systemType: "SPV", totalSystemCapacity: "3" }],
      isLoading: false,
    } as never);
    render(<CreateFieldPlanPage />);
    expect(nextButton()).toBeEnabled();
  });

  it("marks a system without its ICC template, and moves on once every one has it", () => {
    mockSearch = { fieldPlanId: "fp1", step: 3 };
    withPlan(draftPlan);
    vi.mocked(useSystemTypeCapacities).mockReturnValue({
      data: [
        { systemType: "SPV", totalSystemCapacity: "3" },
        { systemType: "SPV", totalSystemCapacity: "3", rectificationSite: true },
      ],
      isLoading: false,
    } as never);
    const { unmount } = render(<CreateFieldPlanPage />);

    expect(screen.getAllByText("Standalone SPV")).toHaveLength(2);
    expect(screen.getByText("Rectification")).toBeInTheDocument();
    fireEvent.click(nextButton());
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
    unmount();

    vi.mocked(useFieldPlanTemplates).mockReturnValue({
      data: [{ id: "t1", systemType: "SPV", totalCapacity: "3", rectificationSite: false, fileStoreId: "f1" }],
      isLoading: false,
    } as never);
    render(<CreateFieldPlanPage />);
    expect(screen.getByRole("button", { name: /^Pre-filling Template/ })).toHaveTextContent("Standalone_SPV_3.xlsx");
    fireEvent.click(nextButton());
    expect(lastSearch()).toEqual({ fieldPlanId: "fp1", step: 4 });
  });

  it("asks before scheduling a draft plan, then saves the work and schedules it", async () => {
    mockSearch = { fieldPlanId: "fp1", step: 4 };
    withPlan(draftPlan);
    render(<CreateFieldPlanPage />);

    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const dialog = await screen.findByRole("alertdialog", { name: "Submit Field Plan" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));

    await screen.findByRole("alertdialog", { name: "Field Plan Created" });
    expect(saveAssignments).toHaveBeenCalledWith({
      create: [],
      update: [expect.objectContaining({ id: "a1", assignedTo: "u9", activityId: "act-1" })],
      remove: [],
    });
    expect(saveFieldPlan).toHaveBeenCalledWith(
      expect.objectContaining({ FieldPlans: [expect.objectContaining({ id: "fp1", status: "SCHEDULED" })] }),
    );
    expect(screen.getByText("Field Plan Name FP-1")).toBeInTheDocument();
  });

  it("won't submit while a role the activity needs is unassigned", async () => {
    mockSearch = { fieldPlanId: "fp1", step: 4 };
    withPlan(draftPlan);
    vi.mocked(useActivityMasters).mockReturnValue({
      data: [
        {
          code: "INS",
          name: "Installation",
          roles: [
            { code: "SUP", name: "Supervisor" },
            { code: "TECH", name: "Technician" },
          ],
        },
      ],
      isLoading: false,
    } as never);
    render(<CreateFieldPlanPage />);

    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(saveAssignments).not.toHaveBeenCalled();
  });

  it("submits a scheduled plan's changes without asking or rescheduling it", async () => {
    mockSearch = { fieldPlanId: "fp1", step: 4 };
    withPlan({ ...draftPlan, status: "SCHEDULED" });
    render(<CreateFieldPlanPage />);

    expect(screen.getAllByText("Edit Field Plan").length).toBeGreaterThan(0);
    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    await screen.findByRole("alertdialog", { name: "Field Plan Updated" });
    expect(saveAssignments).toHaveBeenCalled();
    expect(saveFieldPlan).not.toHaveBeenCalled();
  });
});
