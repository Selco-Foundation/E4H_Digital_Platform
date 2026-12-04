import { apiClient } from "@/shared";
import { createRequestInfo } from "@/shared/api/request-info";

export interface SendLoginOtpCriteria {
  tenantId: string;
  mobileNumber: string;
}

export interface VerifyLoginOtpCriteria {
  tenantId: string;
  mobileNumber: string;
  otp: string;
}

/** POST /user/otp-login/v1/_send -> { resendAfterSeconds, otpValiditySeconds } */
export async function sendLoginOtp(criteria: SendLoginOtpCriteria): Promise<unknown> {
  const { data } = await apiClient.post(
    "/user/otp-login/v1/_send",
    { RequestInfo: createRequestInfo(), ...criteria },
    { params: { tenantId: criteria.tenantId } },
  );
  return data;
}

/**
 * POST /user/otp-login/v1/_verify
 *   -> { loginTicket, loginTicketValiditySeconds, accounts: [{ userName, name, tenantId, roleCodes }] }
 */
export async function verifyLoginOtp(criteria: VerifyLoginOtpCriteria): Promise<unknown> {
  const { data } = await apiClient.post(
    "/user/otp-login/v1/_verify",
    { RequestInfo: createRequestInfo(), ...criteria },
    { params: { tenantId: criteria.tenantId } },
  );
  return data;
}
