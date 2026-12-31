import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn();

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  Navigate: ({ to }: { to: string }) => <p>redirected to {to}</p>,
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("../../hooks/use-raise-ticket", () => ({ useRaiseTicket: vi.fn() }));

import { useAuthStore } from "@/shared";
import { useRaiseTicket } from "../../hooks/use-raise-ticket";
import { CreateIncidentPage } from "./CreateIncidentPage";

type Ticket = ReturnType<typeof useRaiseTicket>;

function mockTicket(overrides: Partial<Ticket> = {}): Ticket {
  const ticket = {
    step: 1,
    next: vi.fn(),
    back: vi.fn(),
    canContinue: true,
    isLoading: false,
    isCheckingDuplicates: false,
    existingTickets: [],
    continueDespiteExisting: vi.fn(),
    values: {
      district: "BIDAR",
      block: "AURAD",
      facility: "FAC_1",
      component: "Battery",
      observation: "NotCharging",
      working: "NON_FUNCTIONAL",
      comments: "",
    },
    options: {
      districts: [],
      blocks: [],
      facilities: [],
      components: [{ value: "Battery", label: "Battery" }],
      observations: [
        { value: "NotCharging", label: "Not charging" },
        { value: "Leakage", label: "Leakage" },
      ],
      workingOptions: [
        { value: "FUNCTIONAL", label: "Yes" },
        { value: "NON_FUNCTIONAL", label: "No" },
      ],
    },
    showLocation: false,
    componentLocked: false,
    answersLocked: false,
    firRequired: false,
    set: {
      district: vi.fn(),
      block: vi.fn(),
      facility: vi.fn(),
      component: vi.fn(),
      observation: vi.fn(),
      working: vi.fn(),
      comments: vi.fn(),
    },
    uploads: {
      uploads: [],
      errors: {},
      add: vi.fn(),
      remove: vi.fn(),
      isUploading: false,
      hasFir: false,
      documents: [],
    },
    submit: { isPending: false },
    submittedTicketId: undefined,
    ...overrides,
  } as unknown as Ticket;
  vi.mocked(useRaiseTicket).mockReturnValue(ticket);
  return ticket;
}

beforeEach(() => {
  mockNavigate.mockReset();
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });
});

afterEach(() => {
  useAuthStore.setState({ user: null });
});

describe("CreateIncidentPage", () => {
  it("opens on step 1 with the title, trail and progress", () => {
    mockTicket();
    render(<CreateIncidentPage />);

    expect(screen.getByRole("heading", { name: "Raise a Ticket" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all tickets" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/im/inbox",
    );
    expect(screen.getByText("Step 1 of 4 · Select Component")).toBeInTheDocument();
    expect(screen.getByText("Please select the component")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "No" })).toBeChecked();
  });

  it("records the working answer", async () => {
    const user = userEvent.setup();
    const ticket = mockTicket();
    render(<CreateIncidentPage />);

    await user.click(screen.getByRole("radio", { name: "Yes" }));
    expect(ticket.set.working).toHaveBeenCalledWith("FUNCTIONAL");
  });

  it("goes back to all tickets from step 1, and a step back from later steps", async () => {
    const user = userEvent.setup();
    mockTicket();
    const { unmount } = render(<CreateIncidentPage />);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/sem-ui/employee/im/inbox" });
    unmount();

    const ticket = mockTicket({ step: 2 });
    render(<CreateIncidentPage />);
    await user.click(screen.getByRole("button", { name: "Back" }));
    expect(ticket.back).toHaveBeenCalled();
  });

  it("holds Next until the step is complete", async () => {
    const user = userEvent.setup();
    mockTicket({ canContinue: false });
    const { unmount } = render(<CreateIncidentPage />);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    unmount();

    const ticket = mockTicket();
    render(<CreateIncidentPage />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(ticket.next).toHaveBeenCalled();
  });

  it("lists the observations as radios on step 2", async () => {
    const user = userEvent.setup();
    const ticket = mockTicket({ step: 2 });
    render(<CreateIncidentPage />);

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Not charging" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "Leakage" }));
    expect(ticket.set.observation).toHaveBeenCalledWith("Leakage");
  });

  it("asks for comments and uploads on step 3", () => {
    mockTicket({ step: 3 });
    render(<CreateIncidentPage />);

    expect(screen.getByLabelText("Comments")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tap to upload images" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tap to upload videos" })).toBeInTheDocument();
    expect(screen.queryByText("Upload FIR / Police Letter")).not.toBeInTheDocument();
  });

  it("previews the answers on step 4 and submits", async () => {
    const user = userEvent.setup();
    const ticket = mockTicket({ step: 4 });
    render(<CreateIncidentPage />);

    expect(screen.getByText("Not charging")).toBeInTheDocument();
    expect(screen.getByText("No")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit Ticket" }));
    expect(ticket.next).toHaveBeenCalled();
  });

  it("shows the existing tickets and leaves for all tickets on No", async () => {
    const user = userEvent.setup();
    mockTicket({ step: 2, existingTickets: [{ ticketId: "KA-1", ticketTenantId: "ka" }] });
    render(<CreateIncidentPage />);

    await user.click(screen.getByRole("button", { name: "No" }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/sem-ui/employee/im/inbox" });
  });

  it("covers the screen while the ticket is being submitted", () => {
    mockTicket({ step: 4, submit: { isPending: true } as Ticket["submit"] });
    render(<CreateIncidentPage />);
    expect(screen.getByRole("alertdialog", { name: "Submitting your ticket" })).toBeInTheDocument();
    expect(screen.getByText("Please wait. Don't refresh or close this page.")).toBeInTheDocument();
  });

  it("leaves the screen alone while the wizard checks for existing tickets", () => {
    mockTicket({ step: 2, isCheckingDuplicates: true });
    render(<CreateIncidentPage />);
    expect(screen.queryByText("Submitting your ticket")).not.toBeInTheDocument();
  });

  it("confirms the ticket number once submitted", () => {
    mockTicket({ step: 4, submittedTicketId: "KA-9" });
    render(<CreateIncidentPage />);
    expect(screen.getByText("Ticket No. KA-9")).toBeInTheDocument();
  });

  it("gives CRM one form with every section instead of the wizard", async () => {
    useAuthStore.setState({
      user: { uuid: "u3", roles: [{ code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }] },
    });
    const user = userEvent.setup();
    const ticket = mockTicket();
    render(<CreateIncidentPage />);

    expect(useRaiseTicket).toHaveBeenCalledWith("form");
    expect(screen.queryByText(/Step 1 of 4/)).not.toBeInTheDocument();
    for (const section of ["Ticket Location", "Ticket Details", "Additional Details"]) {
      expect(screen.getByRole("heading", { name: section })).toBeInTheDocument();
    }
    for (const field of ["District", "Block", "Facility", "Issue Type", "Issue Sub Type", "Is the Solar System Working?", "Comments"]) {
      expect(screen.getByLabelText(new RegExp(`^${field.replace("?", "\\?")}`))).toBeInTheDocument();
    }
    await user.click(screen.getByRole("button", { name: "Submit Ticket" }));
    expect(ticket.next).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/sem-ui/employee/im/inbox" });
  });

  it("holds the form's Submit until every answer is in", () => {
    useAuthStore.setState({
      user: { uuid: "u3", roles: [{ code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }] },
    });
    mockTicket({ canContinue: false });
    render(<CreateIncidentPage />);
    expect(screen.getByRole("button", { name: "Submit Ticket" })).toBeDisabled();
  });

  it("gives a facility user the wizard", () => {
    mockTicket();
    render(<CreateIncidentPage />);
    expect(useRaiseTicket).toHaveBeenCalledWith("wizard");
  });

  it("sends anyone who cannot raise tickets back to the ticket list", () => {
    useAuthStore.setState({ user: { uuid: "u2", roles: [{ code: "COMPLAINT_ASSESSOR" }] } });
    mockTicket();
    render(<CreateIncidentPage />);
    expect(screen.getByText("redirected to /sem-ui/employee/im/inbox")).toBeInTheDocument();
  });
});
