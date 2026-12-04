import { loginUser, tenantId } from "@/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendLoginOtp, verifyLoginOtp } from "../services/otp-login";
import { OtpLoginError } from "../utils/otp-login";
import { useOtpLogin } from "./use-otp-login";

vi.mock("../services/otp-login", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../services/otp-login")>();
  return { ...actual, sendLoginOtp: vi.fn(), verifyLoginOtp: vi.fn() };
});

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, loginUser: vi.fn() };
});

function renderOtpLogin() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useOtpLogin(), { wrapper }).result.current;
}

beforeEach(() => {
  vi.mocked(sendLoginOtp).mockReset();
  vi.mocked(verifyLoginOtp).mockReset();
  vi.mocked(loginUser).mockReset();
  window.globalConfigs = { getConfig: () => undefined };
});

describe("useOtpLogin", () => {
  it("sendOtp sends to the state tenant and parses the timers", async () => {
    vi.mocked(sendLoginOtp).mockResolvedValue({ resendAfterSeconds: 30, otpValiditySeconds: 300 });

    await expect(renderOtpLogin().sendOtp("9876543210")).resolves.toEqual({
      resendAfterSeconds: 30,
      otpValiditySeconds: 300,
    });
    expect(sendLoginOtp).toHaveBeenCalledWith({ tenantId: tenantId(), mobileNumber: "9876543210" });
  });

  it("sendOtp rejects with an OtpLoginError built from the backend error", async () => {
    vi.mocked(sendLoginOtp).mockRejectedValue({
      response: { status: 400, data: { Errors: [{ code: "OTP_LIMIT", message: "Too many" }] } },
    });

    await expect(renderOtpLogin().sendOtp("9876543210")).rejects.toMatchObject({
      i18nKey: "OTP_LIMIT",
      fallback: "Too many",
    });
  });

  it("verifyOtp parses the ticket and accounts", async () => {
    vi.mocked(verifyLoginOtp).mockResolvedValue({
      loginTicket: "ticket",
      loginTicketValiditySeconds: 120,
      accounts: [{ userName: "a1", tenantId: "t1", roleCodes: [] }],
    });

    const result = await renderOtpLogin().verifyOtp({ mobileNumber: "9876543210", otp: "123456" });

    expect(verifyLoginOtp).toHaveBeenCalledWith({
      tenantId: tenantId(),
      mobileNumber: "9876543210",
      otp: "123456",
    });
    expect(result.loginTicket).toBe("ticket");
    expect(result.accounts).toHaveLength(1);
  });

  it("verifyOtp defaults a backend rejection to ERR_INVALID_OTP", async () => {
    vi.mocked(verifyLoginOtp).mockRejectedValue({ response: { status: 400, data: {} } });

    await expect(
      renderOtpLogin().verifyOtp({ mobileNumber: "9876543210", otp: "000000" }),
    ).rejects.toMatchObject({ i18nKey: "ERR_INVALID_OTP" });
  });

  it("verifyOtp rejects when the response has no ticket", async () => {
    vi.mocked(verifyLoginOtp).mockResolvedValue({ accounts: [] });

    await expect(
      renderOtpLogin().verifyOtp({ mobileNumber: "9876543210", otp: "123456" }),
    ).rejects.toBeInstanceOf(OtpLoginError);
  });

  it("loginWithTicket calls loginUser with the ticket as password and loginMethod OTP", async () => {
    vi.mocked(loginUser).mockResolvedValue({ access_token: "at" });
    const account = { key: "t1:a1", userName: "a1", name: "", tenantId: "t1", roleCodes: [] };

    await expect(
      renderOtpLogin().loginWithTicket({ account, loginTicket: "ticket" }),
    ).resolves.toEqual({ access_token: "at" });
    expect(loginUser).toHaveBeenCalledWith({
      username: "a1",
      password: "ticket",
      tenantId: "t1",
      loginMethod: "OTP",
    });
  });

  it("loginWithTicket flags failures that never reached the server as network errors", async () => {
    vi.mocked(loginUser).mockRejectedValue(new Error("Network Error"));
    const account = { key: "t1:a1", userName: "a1", name: "", tenantId: "t1", roleCodes: [] };

    await expect(
      renderOtpLogin().loginWithTicket({ account, loginTicket: "ticket" }),
    ).rejects.toMatchObject({ isNetworkError: true });
  });
});
