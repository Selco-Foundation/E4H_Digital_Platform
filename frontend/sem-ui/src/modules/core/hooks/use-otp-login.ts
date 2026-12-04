import { loginUser, tenantId, type LoginResponse } from "@/shared";
import { useMutation } from "@tanstack/react-query";
import { sendLoginOtp, verifyLoginOtp } from "../services/otp-login";
import {
  parseSendResponse,
  parseVerifyResponse,
  toOtpLoginError,
  type OtpLoginAccount,
  type SendOtpResult,
  type VerifyOtpResult,
} from "../utils/otp-login";

interface VerifyOtpVariables {
  mobileNumber: string;
  otp: string;
}

interface LoginWithTicketVariables {
  account: OtpLoginAccount;
  loginTicket: string;
}

/**
 * The three calls of employee OTP login. Every mutation rejects with an
 * OtpLoginError ({ i18nKey, fallback, isNetworkError }), so the UI always has a
 * translatable key plus readable English text.
 *
 *   1. sendOtp(mobileNumber)                -> { resendAfterSeconds, otpValiditySeconds }
 *   2. verifyOtp({ mobileNumber, otp })     -> { loginTicket, ticketValiditySeconds, accounts }
 *   3. loginWithTicket({ account, ticket }) -> the same OAuth response as password login
 *
 * The OTP is sent to, and verified against, the state-level tenant: the
 * employee's own tenant is only known once _verify answers.
 */
export function useOtpLogin() {
  const sendMutation = useMutation<SendOtpResult, Error, string>({
    mutationFn: async (mobileNumber) => {
      try {
        return parseSendResponse(await sendLoginOtp({ tenantId: tenantId(), mobileNumber }));
      } catch (error) {
        throw toOtpLoginError(
          error,
          "ERR_OTP_SEND_FAILED",
          "Could not send the OTP. Please check the number and try again.",
        );
      }
    },
  });

  const verifyMutation = useMutation<VerifyOtpResult, Error, VerifyOtpVariables>({
    mutationFn: async ({ mobileNumber, otp }) => {
      let data: unknown;
      try {
        data = await verifyLoginOtp({ tenantId: tenantId(), mobileNumber, otp });
      } catch (error) {
        throw toOtpLoginError(error, "ERR_INVALID_OTP", "The OTP is incorrect or has expired.");
      }
      return parseVerifyResponse(data);
    },
  });

  const loginMutation = useMutation<LoginResponse, Error, LoginWithTicketVariables>({
    mutationFn: async ({ account, loginTicket }) => {
      try {
        return await loginUser({
          username: account.userName,
          password: loginTicket,
          tenantId: account.tenantId,
          loginMethod: "OTP",
        });
      } catch (error) {
        throw toOtpLoginError(
          error,
          "ERR_OTP_LOGIN_FAILED",
          "Login could not be completed. Please request a new OTP.",
        );
      }
    },
  });

  return {
    sendOtp: sendMutation.mutateAsync,
    verifyOtp: verifyMutation.mutateAsync,
    loginWithTicket: loginMutation.mutateAsync,
  };
}
