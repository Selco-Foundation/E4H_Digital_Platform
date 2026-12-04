import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OtpLoginError, type OtpLoginAccount } from "../utils/otp-login";
import { MobileOtpLogin } from "./MobileOtpLogin";

const sendOtp = vi.fn();
const verifyOtp = vi.fn();
const loginWithTicket = vi.fn();

vi.mock("../hooks/use-otp-login", () => ({
  useOtpLogin: () => ({ sendOtp, verifyOtp, loginWithTicket }),
}));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return { ...actual, toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } };
});

import { toast } from "@/ui";

function account(userName: string, overrides: Partial<OtpLoginAccount> = {}): OtpLoginAccount {
  return {
    key: `t1:${userName}`,
    userName,
    name: `${userName} name`,
    tenantId: "t1",
    roleCodes: ["EMPLOYEE"],
    ...overrides,
  };
}

const onAuthenticated = vi.fn();

function renderComponent() {
  return render(<MobileOtpLogin onAuthenticated={onAuthenticated} />);
}

async function submitMobile(user: ReturnType<typeof userEvent.setup>, mobile = "+91 98765 43210") {
  await user.type(screen.getByRole("textbox", { name: /^Mobile number/ }), mobile);
  await user.click(screen.getByRole("button", { name: "Send OTP" }));
}

async function enterOtp(user: ReturnType<typeof userEvent.setup>, otp = "123456") {
  const [first] = await screen.findAllByRole("textbox");
  await user.type(first, otp);
}

beforeEach(() => {
  sendOtp.mockReset();
  verifyOtp.mockReset();
  loginWithTicket.mockReset();
  onAuthenticated.mockReset();
  sendOtp.mockResolvedValue({ resendAfterSeconds: 30, otpValiditySeconds: 300 });
});

describe("MobileOtpLogin", () => {
  it("validates the mobile number before sending an OTP", async () => {
    const user = userEvent.setup();
    renderComponent();

    await user.click(screen.getByRole("button", { name: "Send OTP" }));
    expect(await screen.findByText("Mobile number is required")).toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: /^Mobile number/ }), "12345");
    await user.click(screen.getByRole("button", { name: "Send OTP" }));
    expect(await screen.findByText("Enter a valid 10-digit mobile number.")).toBeInTheDocument();
    expect(sendOtp).not.toHaveBeenCalled();
  });

  it("sends the normalized number and shows the OTP step with a masked number and resend timer", async () => {
    const user = userEvent.setup();
    renderComponent();

    await submitMobile(user);

    expect(sendOtp).toHaveBeenCalledWith("9876543210");
    expect(
      await screen.findByText("OTP sent to +91 ******3210. It is valid for 5 minutes."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Resend OTP in 30s" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Verify & Login" })).toBeDisabled();
  });

  it("shows an error toast and stays on the mobile step when sending fails", async () => {
    const user = userEvent.setup();
    sendOtp.mockRejectedValue(new OtpLoginError("OTP_LIMIT", "Too many requests"));
    renderComponent();

    await submitMobile(user);

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Sign in failed", { description: "Too many requests" }),
    );
    expect(screen.getByRole("button", { name: "Send OTP" })).toBeEnabled();
  });

  it("logs straight in when the number has a single account", async () => {
    const user = userEvent.setup();
    const authResponse = { access_token: "at" };
    verifyOtp.mockResolvedValue({
      loginTicket: "ticket",
      ticketValiditySeconds: 120,
      accounts: [account("a1")],
    });
    loginWithTicket.mockResolvedValue(authResponse);
    onAuthenticated.mockResolvedValue(undefined);
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    await vi.waitFor(() => expect(onAuthenticated).toHaveBeenCalledWith(authResponse));
    expect(verifyOtp).toHaveBeenCalledWith({ mobileNumber: "9876543210", otp: "123456" });
    expect(loginWithTicket).toHaveBeenCalledWith({ account: account("a1"), loginTicket: "ticket" });
  });

  it("asks which account to use when the number has several, then logs in as the chosen one", async () => {
    const user = userEvent.setup();
    verifyOtp.mockResolvedValue({
      loginTicket: "ticket",
      ticketValiditySeconds: 120,
      accounts: [account("a1"), account("a2", { roleCodes: ["AMC_REVIEWER", "EMPLOYEE", "X_Y"] })],
    });
    loginWithTicket.mockResolvedValue({ access_token: "at" });
    onAuthenticated.mockResolvedValue(undefined);
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    expect(await screen.findByText("Choose the account to log in with.")).toBeInTheDocument();
    expect(screen.getByText("AMC Reviewer, Employee +1 more")).toBeInTheDocument();
    expect(screen.getByText("Expires in 2:00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Login" })).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: /a2/ }));
    await user.click(screen.getByRole("button", { name: "Login" }));

    await vi.waitFor(() => expect(onAuthenticated).toHaveBeenCalled());
    expect(loginWithTicket).toHaveBeenCalledWith({
      account: account("a2", { roleCodes: ["AMC_REVIEWER", "EMPLOYEE", "X_Y"] }),
      loginTicket: "ticket",
    });
  });

  it("clears the OTP and shows an error when verification fails", async () => {
    const user = userEvent.setup();
    verifyOtp.mockRejectedValue(new OtpLoginError("ERR_INVALID_OTP", "The OTP is incorrect"));
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
        description: "The OTP is incorrect",
      }),
    );
    for (const box of screen.getAllByRole("textbox")) {
      expect(box).toHaveValue("");
    }
  });

  it("goes back to the OTP step with resend available when the server rejects the login", async () => {
    const user = userEvent.setup();
    verifyOtp.mockResolvedValue({
      loginTicket: "ticket",
      ticketValiditySeconds: 120,
      accounts: [account("a1")],
    });
    loginWithTicket.mockRejectedValue(new OtpLoginError("TICKET_USED", "Ticket already used"));
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
        description: "Ticket already used",
      }),
    );
    expect(screen.getByRole("button", { name: "Resend OTP" })).toBeEnabled();
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it("keeps the ticket and shows the account to retry when the login never reached the server", async () => {
    const user = userEvent.setup();
    verifyOtp.mockResolvedValue({
      loginTicket: "ticket",
      ticketValiditySeconds: 120,
      accounts: [account("a1")],
    });
    loginWithTicket
      .mockRejectedValueOnce(new OtpLoginError("ERR_NETWORK_UNAVAILABLE", "Offline", true))
      .mockResolvedValueOnce({ access_token: "at" });
    onAuthenticated.mockResolvedValue(undefined);
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    expect(await screen.findByText("Log in with this account.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Login" }));

    await vi.waitFor(() => expect(onAuthenticated).toHaveBeenCalled());
    expect(loginWithTicket).toHaveBeenLastCalledWith({ account: account("a1"), loginTicket: "ticket" });
  });

  it("asks for a new OTP when the post-login steps fail", async () => {
    const user = userEvent.setup();
    verifyOtp.mockResolvedValue({
      loginTicket: "ticket",
      ticketValiditySeconds: 120,
      accounts: [account("a1")],
    });
    loginWithTicket.mockResolvedValue({ access_token: "at" });
    onAuthenticated.mockRejectedValue(new Error("hrms down"));
    renderComponent();

    await submitMobile(user);
    await enterOtp(user);
    await user.click(screen.getByRole("button", { name: "Verify & Login" }));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
        description: "Login could not be completed. Please request a new OTP.",
      }),
    );
    expect(screen.getByRole("button", { name: "Resend OTP" })).toBeEnabled();
  });

  it("returns to the mobile step with the typed number kept on Change mobile number", async () => {
    const user = userEvent.setup();
    renderComponent();

    await submitMobile(user);
    await user.click(await screen.findByRole("button", { name: "Change mobile number" }));

    expect(screen.getByRole("textbox", { name: /^Mobile number/ })).toHaveValue("+91 98765 43210");
  });
});
