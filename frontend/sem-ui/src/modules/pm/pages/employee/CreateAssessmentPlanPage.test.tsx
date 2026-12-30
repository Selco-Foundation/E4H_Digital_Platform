import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { CreateAssessmentPlanRouteSearch } from "../../routes";
import type { AssessmentPlan } from "../../types/assessment-plan";
import type { ProjectWizardRecord } from "../../types/project";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: CreateAssessmentPlanRouteSearch = { step: 1 };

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
vi.mock("../../hooks/use-field-plan-wizard", () => ({
  useActivityMasters: vi.fn(),
  useAssignableUsers: vi.fn(),
}));
vi.mock("../../hooks/use-assessment-plan-wizard", () => ({
  useAssessmentPlanRecord: vi.fn(),
  useSaveAssessmentPlan: vi.fn(),
  useDownloadAssessmentTemplate: vi.fn(),
  useUploadAssessmentFacilityData: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import {
  useAssessmentPlanRecord,
  useDownloadAssessmentTemplate,
  useSaveAssessmentPlan,
  useUploadAssessmentFacilityData,
} from "../../hooks/use-assessment-plan-wizard";
import { useActivityMasters, useAssignableUsers } from "../../hooks/use-field-plan-wizard";
import { usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import { CreateAssessmentPlanPage } from "./CreateAssessmentPlanPage";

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

const draftPlan: AssessmentPlan = {
  id: "ap1",
  name: "AP-1",
  status: "DRAFT",
  startDate: Date.UTC(2026, 1, 1),
  endDate: Date.UTC(2026, 2, 1),
  healthFacilityCount: 0,
  geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
  assessors: [
    { role: "ENUMERATOR", userId: "u8" },
    { role: "FIELD_POC", userId: "u9" },
  ],
};

const mutation = (mutateAsync: Mock = vi.fn()) => ({ mutateAsync, isPending: false }) as never;
let savePlan: Mock;

function withProject(record: ProjectWizardRecord | null) {
  vi.mocked(useProjectRecord).mockReturnValue({ data: record, isLoading: false, isError: false } as never);
  vi.mocked(usePmJurisdictionScope).mockReturnValue({ areas: null, isLoading: false });
}

function withPlan(plan: AssessmentPlan | null) {
  vi.mocked(useAssessmentPlanRecord).mockReturnValue({
    data: plan,
    isLoading: false,
    isError: false,
    isFetching: false,
  } as never);
}

function lastSearch() {
  return (mockNavigate.mock.calls.at(-1)![0] as { search: CreateAssessmentPlanRouteSearch }).search;
}

beforeEach(() => {
  mockSearch = { step: 1 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withProject(scheduledProject);
  withPlan(null);
  vi.mocked(useActivityMasters).mockReturnValue({
    data: [
      {
        code: "ASSESSMENT",
        name: "Assessment",
        roles: [
          { code: "ENUMERATOR", name: "Enumerator" },
          { code: "FIELD_POC", name: "Field POC" },
        ],
      },
    ],
    isLoading: false,
  } as never);
  vi.mocked(useAssignableUsers).mockReturnValue({
    data: {
      organisations: [{ id: "o1", name: "Vendor One" }],
      users: [
        { uuid: "u8", name: "Ravi", emailId: "r@x", organizationId: "o1", roleCodes: ["ENUMERATOR"] },
        { uuid: "u9", name: "Asha", emailId: "a@x", organizationId: "o1", roleCodes: ["FIELD_POC"] },
      ],
    },
    isSuccess: true,
  } as never);
  savePlan = vi.fn().mockResolvedValue({ id: "ap1" });
  vi.mocked(useSaveAssessmentPlan).mockReturnValue(mutation(savePlan));
  vi.mocked(useDownloadAssessmentTemplate).mockReturnValue(mutation());
  vi.mocked(useUploadAssessmentFacilityData).mockReturnValue(mutation());
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  mockNavigate.mockClear();
  vi.clearAllMocks();
});

const nextButton = () => screen.getByRole("button", { name: "Next" });

describe("CreateAssessmentPlanPage", () => {
  it("won't add an assessment plan to a project still in draft", () => {
    withProject({ ...scheduledProject, status: undefined });
    render(<CreateAssessmentPlanPage />);

    expect(screen.getByText("Submit the project before adding assessment plans to it.")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("starts a new plan on its details, with Next held until they are complete", () => {
    render(<CreateAssessmentPlanPage />);

    expect(screen.getAllByText("Create Assessment Plan").length).toBeGreaterThan(0);
    expect(screen.getByText("Step 1 of 3 · Assessment Details")).toBeInTheDocument();
    expect(screen.getByLabelText(/Assessment Name/)).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("sends a reload of an unsaved plan back to its details", () => {
    mockSearch = { step: 3 };
    render(<CreateAssessmentPlanPage />);

    expect(lastSearch()).toEqual({ assessmentId: undefined, step: 1 });
  });

  it("saves a changed name before moving on", async () => {
    mockSearch = { assessmentId: "ap1", step: 1 };
    withPlan(draftPlan);
    render(<CreateAssessmentPlanPage />);

    fireEvent.change(await screen.findByLabelText(/Assessment Name/), { target: { value: "AP-1 North" } });
    fireEvent.click(nextButton());

    await waitFor(() => expect(lastSearch()).toEqual({ assessmentId: "ap1", step: 2 }));
    expect(savePlan).toHaveBeenCalledWith({
      plan: expect.objectContaining({
        id: "ap1",
        name: "AP-1 North",
        geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
      }),
    });
  });

  it("moves on from unchanged details without saving them", async () => {
    mockSearch = { assessmentId: "ap1", step: 1 };
    withPlan(draftPlan);
    render(<CreateAssessmentPlanPage />);

    await waitFor(() => expect(nextButton()).toBeEnabled());
    fireEvent.click(nextButton());

    expect(savePlan).not.toHaveBeenCalled();
    expect(lastSearch()).toEqual({ assessmentId: "ap1", step: 2 });
  });

  it("needs facilities on the plan before choosing its assessors", () => {
    mockSearch = { assessmentId: "ap1", step: 2 };
    withPlan(draftPlan);
    const { unmount } = render(<CreateAssessmentPlanPage />);
    expect(nextButton()).toBeDisabled();
    unmount();

    withPlan({ ...draftPlan, healthFacilityCount: 4 });
    render(<CreateAssessmentPlanPage />);
    expect(nextButton()).toBeEnabled();
  });

  it("shows only organisation, role and user for each assessor", async () => {
    mockSearch = { assessmentId: "ap1", step: 3 };
    withPlan({ ...draftPlan, healthFacilityCount: 4 });
    render(<CreateAssessmentPlanPage />);

    const table = await screen.findByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual(["Activity", "Organization", "Role", "Email", "Actions"]);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
  });

  it("asks before activating a draft plan, then sends its assessors with it", async () => {
    mockSearch = { assessmentId: "ap1", step: 3 };
    withPlan({ ...draftPlan, healthFacilityCount: 4 });
    render(<CreateAssessmentPlanPage />);

    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);
    const dialog = await screen.findByRole("alertdialog", { name: "Submit Assessment Plan" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));

    await screen.findByRole("alertdialog", { name: "Assessment Plan Created" });
    expect(savePlan).toHaveBeenCalledWith({
      plan: expect.objectContaining({ id: "ap1", status: "ACTIVE" }),
      assessors: [
        { role: "ENUMERATOR", userId: "u8" },
        { role: "FIELD_POC", userId: "u9" },
      ],
    });
    expect(screen.getByText("Assessment Plan Name AP-1")).toBeInTheDocument();
  });

  it("won't submit while a role the assessment needs is unassigned", async () => {
    mockSearch = { assessmentId: "ap1", step: 3 };
    withPlan({ ...draftPlan, healthFacilityCount: 4, assessors: [{ role: "ENUMERATOR", userId: "u8" }] });
    render(<CreateAssessmentPlanPage />);

    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(savePlan).not.toHaveBeenCalled();
  });

  it("submits an active plan's changes without asking", async () => {
    mockSearch = { assessmentId: "ap1", step: 3 };
    withPlan({ ...draftPlan, status: "ACTIVE", healthFacilityCount: 4 });
    render(<CreateAssessmentPlanPage />);

    expect(screen.getAllByText("Edit Assessment Plan").length).toBeGreaterThan(0);
    const submit = await screen.findByRole("button", { name: "Submit" });
    await waitFor(() => expect(submit).toBeEnabled());
    fireEvent.click(submit);

    await screen.findByRole("alertdialog", { name: "Assessment Plan Updated" });
    expect(savePlan).toHaveBeenCalledWith(expect.objectContaining({ plan: expect.objectContaining({ status: "ACTIVE" }) }));
  });
});
