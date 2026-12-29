import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const mockPhotoUploadMutate = vi.fn();

// jsdom can neither lay out the cropper nor draw on a canvas.
vi.mock("react-easy-crop", async () => {
  const { useEffect } = await import("react");
  return {
    default: function Cropper({ onCropComplete, mediaProps }: any) {
      useEffect(() => onCropComplete({}, { x: 0, y: 0, width: 10, height: 10 }), []);
      return <img alt="crop-source" onError={mediaProps.onError} />;
    },
  };
});

vi.mock("../../utils/photo-crop", () => ({
  cropPhoto: () => Promise.resolve(new File(["c"], "me.jpg", { type: "image/jpeg" })),
}));

vi.mock("../../hooks/use-profile-photo-upload", () => ({
  useProfilePhotoUpload: () => ({ mutate: mockPhotoUploadMutate, isPending: false }),
}));

let mockMobileChange: {
  latest?: Record<string, unknown>;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} = { latest: undefined, isLoading: false, isError: false, refetch: vi.fn() };

vi.mock("../../hooks/use-mobile-change-requests", () => ({
  useMobileChangeRequests: () => mockMobileChange,
}));

vi.mock("../../hooks/use-cancel-mobile-change-request", () => ({
  useCancelMobileChangeRequest: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../../hooks/use-profile-validation-config", async () => {
  const { DEFAULT_PROFILE_VALIDATION_CONFIG } = await import("../../utils/profile-validation");
  return { useProfileValidationConfig: () => DEFAULT_PROFILE_VALIDATION_CONFIG };
});

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    searchCurrentUser: vi.fn(),
    updateUserProfile: vi.fn(),
    extractApiErrorMessage: vi.fn(),
  };
});

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import {
  extractApiErrorMessage,
  readActiveLocale,
  searchCurrentUser,
  tenantId,
  updateUserProfile,
  useAuthStore,
} from "@/shared";
import { toast } from "@/ui";
import { ProfilePage } from "./ProfilePage";

const authedUser = {
  uuid: "u1",
  name: "Jane Doe",
  userName: "jdoe",
  mobileNumber: "9876543210",
  roles: [],
};
const initialAuthState = useAuthStore.getState();

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <ProfilePage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  mockMobileChange = { latest: undefined, isLoading: false, isError: false, refetch: vi.fn() };
  mockPhotoUploadMutate.mockReset();
  URL.createObjectURL ??= vi.fn();
  URL.revokeObjectURL ??= vi.fn();
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  vi.mocked(searchCurrentUser).mockReset();
  vi.mocked(updateUserProfile).mockReset();
  vi.mocked(extractApiErrorMessage).mockReset();
  useAuthStore.setState({
    user: authedUser,
    accessToken: "token-1",
    employeeTenantId: "tenant-1",
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("ProfilePage", () => {
  it("shows a loading indicator while the profile is being fetched", () => {
    vi.mocked(searchCurrentUser).mockReturnValue(new Promise(() => {}));
    renderPage();

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("does not fetch and stops loading when there is no authenticated session", async () => {
    useAuthStore.setState({ user: null, accessToken: null, employeeTenantId: null });
    renderPage();

    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());
    expect(searchCurrentUser).not.toHaveBeenCalled();
  });

  it("renders breadcrumbs linking back to the overview", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();

    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/sem-ui/employee",
    );
    expect(screen.getByRole("navigation", { name: "breadcrumb" })).toHaveTextContent("Profile Settings");
  });

  it("renders the loaded profile's name, mobile number and email", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      mobileNumber: "9876543210",
      emailId: "jane@example.com",
    });
    renderPage();

    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByLabelText(/^Name/)).toHaveValue("Jane Doe");
    expect(screen.getByText("Mobile No.")).toBeInTheDocument();
    expect(screen.getByDisplayValue("9876543210")).toBeDisabled();
    expect(screen.getByLabelText(/^Email/)).toHaveValue("jane@example.com");
    expect(searchCurrentUser).toHaveBeenCalledWith("u1", "tenant-1", "token-1", authedUser);
  });

  it("shows the load-failure toast using the extracted API error message when available", async () => {
    vi.mocked(searchCurrentUser).mockRejectedValue(new Error("boom"));
    vi.mocked(extractApiErrorMessage).mockReturnValue("Profile not found");
    renderPage();

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to load profile", {
        description: "Profile not found",
      }),
    );
  });

  it("falls back to the generic message when the load-failure error can't be extracted", async () => {
    vi.mocked(searchCurrentUser).mockRejectedValue(new Error("boom"));
    vi.mocked(extractApiErrorMessage).mockReturnValue(undefined);
    renderPage();

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Failed to load profile", {
        description: "Something went wrong. Please try again.",
      }),
    );
  });

  it("shows a validation message for an invalid email and does not call updateUserProfile", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.clear(screen.getByLabelText(/^Email/));
    // "foo@bar" satisfies the <input type="email"> field's own native HTML5
    // constraint validation (which would otherwise silently block the click
    // from ever reaching react-hook-form's submit handler), while still
    // failing this page's own dot-requiring regex.
    await user.type(screen.getByLabelText(/^Email/), "foo@bar");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it("disables Save until a field is actually changed, then saves and re-disables it on success", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      mobileNumber: "9876543210",
      emailId: "jane@example.com",
      photo: "https://fs/old.png,https://fs/old-small.png",
    });
    vi.mocked(updateUserProfile).mockResolvedValue(null);
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    await user.clear(screen.getByLabelText(/^Name/));
    await user.type(screen.getByLabelText(/^Name/), "Jane Smith");
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Save" }));

    // micro-ui's request: the saved login user plus the edited fields, under the state tenant.
    // The untouched photo goes as "http" (egov-user keeps the stored one), not the long URL list.
    expect(updateUserProfile).toHaveBeenCalledWith(
      {
        ...authedUser,
        name: "Jane Smith",
        gender: undefined,
        emailId: "jane@example.com",
        photo: "http",
        locale: readActiveLocale(),
      },
      tenantId(),
      "token-1",
      authedUser,
    );
    await vi.waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Profile updated successfully"),
    );
    expect(useAuthStore.getState().user?.name).toBe("Jane Smith");
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeDisabled());
  });

  it("doesn't send the _search record back, so its dob format can't break the update", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      gender: "FEMALE",
      dob: "1990-05-30",
    });
    vi.mocked(updateUserProfile).mockResolvedValue(null);
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.type(screen.getByLabelText(/^Name/), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(updateUserProfile).toHaveBeenCalled());
    const sent = vi.mocked(updateUserProfile).mock.calls[0][0];
    expect(sent).not.toHaveProperty("dob");
    expect(sent.gender).toBe("FEMALE");
  });

  it("shows micro-ui's name message while typing without blocking Save", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    vi.mocked(updateUserProfile).mockResolvedValue(null);
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.type(screen.getByLabelText(/^Name/), "2");
    expect(
      screen.getByText("Enter a valid name (letters and spaces, up to 50 characters)"),
    ).toBeInTheDocument();

    // Digits pass micro-ui's Save rule (the MDMS name pattern), so the save still goes through.
    await user.click(screen.getByRole("button", { name: "Save" }));
    await vi.waitFor(() => expect(updateUserProfile).toHaveBeenCalled());
  });

  it("blocks Save with a toast when the name breaks the MDMS rule", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.type(screen.getByLabelText(/^Name/), "@");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(toast.error).toHaveBeenCalledWith(
      "Enter a valid name (letters and spaces, up to 50 characters)",
    );
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it("blocks Save with a toast when the email has no @ or .", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.type(screen.getByLabelText(/^Email/), "jane");
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(toast.error).toHaveBeenCalledWith("Enter a valid email address");
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it("blocks Save when the saved login user's mobile number isn't 10 digits", async () => {
    const user = userEvent.setup();
    useAuthStore.setState({ user: { ...authedUser, mobileNumber: undefined } });
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.type(screen.getByLabelText(/^Name/), "x");
    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(toast.error).toHaveBeenCalledWith(
      "Enter a valid 10-digit mobile number starting with 6-9",
    );
    expect(updateUserProfile).not.toHaveBeenCalled();
  });

  it("ignores an email typed exactly as the login username, as micro-ui does", () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();

    return vi
      .waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument())
      .then(() => {
        fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "jdoe" } });
        expect(screen.getByLabelText(/^Email/)).toHaveValue("");
      });
  });

  it("shows the update-failure toast with no description, matching the page's current (undocumented) fallback", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    vi.mocked(updateUserProfile).mockRejectedValue(new Error("boom"));
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.clear(screen.getByLabelText(/^Name/));
    await user.type(screen.getByLabelText(/^Name/), "Jane Smith");
    await user.click(screen.getByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Failed to update profile"));
    // Confirm this call carried no second (description) argument at all —
    // unlike the load-failure path above, this catch block passes no
    // description whatsoever (see the finding in the final report).
    expect(vi.mocked(toast.error).mock.calls.at(-1)).toHaveLength(1);
  });

  it("uploads a new photo, enables Save, and saves the new fileStoreId", async () => {
    const user = userEvent.setup();
    mockPhotoUploadMutate.mockImplementation((_vars, options) => options.onSuccess("fs-new"));
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      photo: "https://fs/old.png,https://fs/old-small.png",
    });
    vi.mocked(updateUserProfile).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      photo: "https://fs/new.png,https://fs/new-small.png",
    });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByTestId("profile-photo-input"), {
      target: { files: [new File(["x"], "me.png", { type: "image/png" })] },
    });
    await user.click(screen.getByRole("button", { name: "Apply" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await vi.waitFor(() =>
      expect(updateUserProfile).toHaveBeenCalledWith(
        expect.objectContaining({ photo: "fs-new" }),
        tenantId(),
        "token-1",
        authedUser,
      ),
    );
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeDisabled());
  });

  it("deletes the photo, enables Save, and saves photo as null", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      photo: "https://fs/old.png",
    });
    vi.mocked(updateUserProfile).mockResolvedValue({ uuid: "u1", name: "Jane Doe", photo: null });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Save" }));

    await vi.waitFor(() =>
      expect(updateUserProfile).toHaveBeenCalledWith(
        expect.objectContaining({ photo: null }),
        tenantId(),
        "token-1",
        authedUser,
      ),
    );
  });

  it("shows 'Request to change mobile number' only to COMPLAINANT users and opens the dialog", async () => {
    const user = userEvent.setup();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    useAuthStore.setState({ user: { ...authedUser, roles: [{ code: "COMPLAINANT" }] } });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "Request to change mobile number" }));

    expect(
      screen.getByRole("dialog", { name: "Request to change mobile number" }),
    ).toBeInTheDocument();
  });

  it("shows a pending request's tile and disables the request link", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    useAuthStore.setState({ user: { ...authedUser, roles: [{ code: "COMPLAINANT" }] } });
    mockMobileChange.latest = {
      id: "r1",
      status: "PENDING",
      isPending: true,
      newMobileNumber: "8799350823",
      createdTime: new Date(2026, 4, 30).getTime(),
    };
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByText("Mobile number change request")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("+91 87993 50823")).toBeInTheDocument();
    expect(screen.getByText("30-05-2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request to change mobile number" })).toBeDisabled();
  });

  it("offers Raise New Request after a rejection", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    useAuthStore.setState({ user: { ...authedUser, roles: [{ code: "COMPLAINANT" }] } });
    mockMobileChange.latest = {
      id: "r1",
      status: "REJECTED",
      isPending: false,
      newMobileNumber: "8799350823",
    };
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Raise New Request" })).toBeEnabled();
  });

  it("shows the approved number once the CRM approves the request", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({
      uuid: "u1",
      name: "Jane Doe",
      mobileNumber: "9876543210",
    });
    useAuthStore.setState({ user: { ...authedUser, roles: [{ code: "COMPLAINANT" }] } });
    mockMobileChange.latest = {
      id: "r1",
      status: "APPROVED",
      isPending: false,
      currentMobileNumber: "9876543210",
      newMobileNumber: "9123456789",
      actionTime: Date.now(),
    };
    renderPage();

    expect(await screen.findByDisplayValue("9123456789")).toBeDisabled();
  });

  it("hides the request link while the latest request is loading", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    useAuthStore.setState({ user: { ...authedUser, roles: [{ code: "COMPLAINANT" }] } });
    mockMobileChange.isLoading = true;
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(
      screen.queryByRole("button", { name: "Request to change mobile number" }),
    ).not.toBeInTheDocument();
  });

  it("hides 'Request to change mobile number' from users without the COMPLAINANT role", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(
      screen.queryByRole("button", { name: "Request to change mobile number" }),
    ).not.toBeInTheDocument();
  });

  it("shows the change-password form inline instead of linking to a separate page", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", name: "Jane Doe" });
    renderPage();
    await vi.waitFor(() => expect(screen.queryByText("Loading...")).not.toBeInTheDocument());

    expect(screen.getByRole("heading", { name: "Password" })).toBeInTheDocument();
    expect(document.querySelector('input[name="currentPassword"]')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change Password" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Change Password" })).not.toBeInTheDocument();
  });
});
