import { apiClient } from "@/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sendLoginOtp, verifyLoginOtp } from "./otp-login";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("sendLoginOtp", () => {
  it("posts the mobile number to _send and returns the response verbatim", async () => {
    const raw = { resendAfterSeconds: 30, otpValiditySeconds: 300, extra: "kept" };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    const result = await sendLoginOtp({ tenantId: "state", mobileNumber: "9876543210" });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/user/otp-login/v1/_send",
      { RequestInfo: { apiId: "Rainmaker" }, tenantId: "state", mobileNumber: "9876543210" },
      { params: { tenantId: "state" } },
    );
    expect(result).toBe(raw);
  });
});

describe("verifyLoginOtp", () => {
  it("posts the mobile number and OTP to _verify and returns the response verbatim", async () => {
    const raw = { loginTicket: "ticket", accounts: [] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    const result = await verifyLoginOtp({
      tenantId: "state",
      mobileNumber: "9876543210",
      otp: "123456",
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      "/user/otp-login/v1/_verify",
      {
        RequestInfo: { apiId: "Rainmaker" },
        tenantId: "state",
        mobileNumber: "9876543210",
        otp: "123456",
      },
      { params: { tenantId: "state" } },
    );
    expect(result).toBe(raw);
  });
});
