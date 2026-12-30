import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import type { CreateAmcRouteSearch } from "../../routes";
import type { AmcConfiguration } from "../../types/amc-plan";
import type { ProjectWizardRecord } from "../../types/project";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: CreateAmcRouteSearch = { step: 1 };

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
vi.mock("../../hooks/use-amc-wizard", () => ({
  useAmcPlanRecord: vi.fn(),
  useAmcConfiguration: vi.fn(),
  useDownloadAmcTemplate: vi.fn(),
  useUploadAmcFacilityData: vi.fn(),
}));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { toast } from "@/ui";
import {
  useAmcConfiguration,
  useAmcPlanRecord,
  useDownloadAmcTemplate,
  useUploadAmcFacilityData,
} from "../../hooks/use-amc-wizard";
import { useActivityMasters, useAssignableUsers } from "../../hooks/use-field-plan-wizard";
import { usePmJurisdictionScope, useProjectRecord } from "../../hooks/use-project-wizard";
import { CreateAmcPage } from "./CreateAmcPage";

const initialAuth = useAuthStore.getState();

const scheduledProject: ProjectWizardRecord = {
  status: "SCHEDULED",
  project: {
    id: "p1",
    name: "PRJ-2026-01",
    additionalDetails: {
      geographyDetails: {
        state: { code: "BR" },
        districts: [{ code: "PATNA", stateCode: "BR" }],
        blocks: [{ code: "PATNA_B1", districtCode: "PATNA" }],
      },
    },
  },
};

const savedConfiguration: AmcConfiguration = {
  id: "c1",
  amcPlanId: "amc1",
  geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
  assignments: [
    { assignedUser: "u8", role: { code: "AMC_FIELD_STAFF" }, pocNumber: "PO-1", auditDetails: { createdTime: 1 } },
    { assignedUser: "u9", role: { code: "AMC_SUPERVISOR" }, pocNumber: "PO-1", auditDetails: { createdTime: 2 } },
  ],
};

const mutation = (mutateAsync: Mock = vi.fn()) => ({ mutateAsync, isPending: false }) as never;
let upload: Mock;

function withProject(record: ProjectWizardRecord | null) {
  vi.mocked(useProjectRecord).mockReturnValue({ data: record, isLoading: false, isError: false } as never);
  vi.mocked(usePmJurisdictionScope).mockReturnValue({ areas: null, isLoading: false });
}

function withConfiguration(configuration: AmcConfiguration | null) {
  vi.mocked(useAmcConfiguration).mockReturnValue({
    data: configuration,
    isLoading: false,
    isError: false,
    isSuccess: true,
  } as never);
}

function lastSearch() {
  return (mockNavigate.mock.calls.at(-1)![0] as { search: CreateAmcRouteSearch }).search;
}

const nextButton = () => screen.getByRole("button", { name: "Next" });

beforeEach(() => {
  mockSearch = { step: 1 };
  useAuthStore.setState({ user: { uuid: "pm1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  withProject(scheduledProject);
  withConfiguration(null);
  vi.mocked(useAmcPlanRecord).mockReturnValue({ data: { id: "amc1", name: "AMC-PATNA" } } as never);
  vi.mocked(useActivityMasters).mockReturnValue({
    data: [
      {
        code: "AMC",
        name: "AMC",
        roles: [
          { code: "AMC_FIELD_STAFF", name: "Field Staff" },
          { code: "AMC_SUPERVISOR", name: "Supervisor" },
        ],
      },
    ],
    isLoading: false,
  } as never);
  vi.mocked(useAssignableUsers).mockReturnValue({
    data: {
      organisations: [{ id: "o1", name: "Vendor One" }],
      users: [
        { uuid: "u8", name: "Ravi", emailId: "r@x", organizationId: "o1", roleCodes: ["AMC_FIELD_STAFF"] },
        { uuid: "u9", name: "Asha", emailId: "a@x", organizationId: "o1", roleCodes: ["AMC_SUPERVISOR"] },
      ],
    },
    isSuccess: true,
    isError: false,
  } as never);
  upload = vi.fn().mockResolvedValue({ name: "done.xlsx", data: new Blob(["x"]), errorCount: 0 });
  vi.mocked(useDownloadAmcTemplate).mockReturnValue(mutation());
  vi.mocked(useUploadAmcFacilityData).mockReturnValue(mutation(upload));
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("CreateAmcPage", () => {
  it("won't add an AMC to a project still in draft", () => {
    withProject({ ...scheduledProject, status: "DRAFT" });
    render(<CreateAmcPage />);

    expect(screen.getByText("Submit the project before adding an AMC to it.")).toBeInTheDocument();
  });

  it("starts a new AMC on its places, with Next held until a district and block are picked", () => {
    render(<CreateAmcPage />);

    expect(screen.getByRole("heading", { name: "Create AMC" })).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 3 · Geography Details")).toBeInTheDocument();
    expect(nextButton()).toBeDisabled();
  });

  it("sends a reload of a new AMC past its first step back to it", async () => {
    mockSearch = { step: 2 };
    render(<CreateAmcPage />);

    await waitFor(() => expect(lastSearch()).toEqual({ amcPlanId: undefined, step: 1 }));
  });

  it("starts an AMC opened from its project from its places", () => {
    mockSearch = { amcPlanId: "amc1", step: 1 };
    withConfiguration(savedConfiguration);
    render(<CreateAmcPage />);

    expect(screen.getByRole("heading", { name: "Edit AMC" })).toBeInTheDocument();
    expect(nextButton()).toBeEnabled();
  });

  it("lists the AMC's users with only PO number, organisation, role and user", async () => {
    mockSearch = { amcPlanId: "amc1", step: 2 };
    withConfiguration(savedConfiguration);
    render(<CreateAmcPage />);

    const table = await screen.findByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers).toEqual(["Activity", "PO Number", "Organization", "Role", "Email", "Actions"]);
    expect(within(table).getAllByRole("textbox", { name: "PO Number" }).map((input) => (input as HTMLInputElement).value)).toEqual([
      "PO-1",
      "PO-1",
    ]);
  });

  it("refuses users on different PO numbers", async () => {
    mockSearch = { amcPlanId: "amc1", step: 2 };
    withConfiguration(savedConfiguration);
    render(<CreateAmcPage />);

    const table = await screen.findByRole("table");
    fireEvent.change(within(table).getAllByRole("textbox", { name: "PO Number" })[1], { target: { value: "PO-2" } });
    fireEvent.click(nextButton());

    expect(toast.error).toHaveBeenCalledWith("All PO numbers must be the same");
    expect(mockNavigate).not.toHaveBeenCalledWith(expect.objectContaining({ search: expect.objectContaining({ step: 3 }) }));
  });

  it("refuses users that leave a role of the AMC unassigned", async () => {
    mockSearch = { amcPlanId: "amc1", step: 2 };
    withConfiguration({ ...savedConfiguration, assignments: [savedConfiguration.assignments![0]] });
    render(<CreateAmcPage />);

    await screen.findByRole("table");
    fireEvent.click(nextButton());

    expect(toast.error).toHaveBeenCalledWith("Assign every role the activity needs");
  });

  it("uploads the facilities with the users and places, then ends on the AMC updated", async () => {
    mockSearch = { amcPlanId: "amc1", step: 2 };
    withConfiguration(savedConfiguration);
    const { rerender } = render(<CreateAmcPage />);

    await screen.findByRole("table");
    fireEvent.click(nextButton());
    expect(lastSearch()).toEqual({ amcPlanId: "amc1", step: 3 });

    mockSearch = { amcPlanId: "amc1", step: 3 };
    rerender(<CreateAmcPage />);
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    fireEvent.change(screen.getByTestId("facility-data-input"), {
      target: { files: [new File(["rows"], "amc.xlsx")] },
    });

    await waitFor(() => expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled());
    expect(upload).toHaveBeenCalledWith({
      file: expect.any(File),
      request: {
        projectId: "p1",
        amcPlanId: "amc1",
        geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
        userInfoList: [
          expect.objectContaining({
            vendorId: "o1",
            vendor: "Vendor One",
            users: [
              expect.objectContaining({ uuid: "u8", pocNumber: "PO-1", assignedBy: "pm1" }),
              expect.objectContaining({ uuid: "u9", role: { code: "AMC_SUPERVISOR", name: "Supervisor" } }),
            ],
          }),
        ],
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alertdialog", { name: "AMC Updated" })).toBeInTheDocument();
  });
});
