import { translateOr } from "../i18n/translate-or";
import type { AuthUser } from "../stores/auth-store";
import { z } from "zod";

/**
 * Helpers for "request to change registered mobile number", ported from
 * micro-ui (`libraries/src/utils/mobileChangeRequest.js`). Localization keys
 * are the same ones micro-ui uses, so existing translations carry over.
 */

/** Only facility users (HCR, role COMPLAINANT) may raise a request; the backend rejects anyone else. */
export const MOBILE_CHANGE_REQUESTER_ROLE = "COMPLAINANT";

/** 10-digit Indian mobile starting 6-9. Same rule as the backend's INDIAN_MOBILE pattern. */
export const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export function canRequestMobileChange(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.roles?.some((role) => role.code === MOBILE_CHANGE_REQUESTER_ROLE));
}

/** Keeps digits only, max 10, so "+91" or spaces typed/pasted by the user don't break validation. */
export function sanitizeNewMobileInput(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 10);
}

/** "8956452476" → "89564 52476", the grouping the design shows after +91. */
export function formatMobileNumber(number: string): string {
  return number.length === 10 ? `${number.slice(0, 5)} ${number.slice(5)}` : number;
}

/** Client-side check for fast feedback only; the backend re-validates. */
export function createMobileChangeSchema(t: (key: string) => string, currentMobileNumber?: string) {
  return z.object({
    newMobileNumber: z
      .string()
      .trim()
      .min(1, translateOr(t, "MOBILE_CHANGE_NUMBER_REQUIRED", "Please enter the new mobile number"))
      .regex(
        INDIAN_MOBILE_REGEX,
        translateOr(
          t,
          "MOBILE_CHANGE_ERR_INVALID_MOBILE_NUMBER",
          "Enter a valid 10-digit mobile number starting with 6-9",
        ),
      )
      .refine((value) => !currentMobileNumber || value !== currentMobileNumber.trim(), {
        message: translateOr(
          t,
          "MOBILE_CHANGE_SAME_NUMBER",
          "New mobile number must be different from your registered mobile number",
        ),
      }),
  });
}

/** Backend error code -> [localization key, English fallback]. Same map as micro-ui's ERROR_CODE_TO_KEY. */
const ERROR_MESSAGES: Record<string, readonly [string, string]> = {
  INVALID_MOBILE_NUMBER: [
    "MOBILE_CHANGE_ERR_INVALID_MOBILE_NUMBER",
    "Enter a valid 10-digit mobile number starting with 6-9",
  ],
  SAME_MOBILE_NUMBER: [
    "MOBILE_CHANGE_SAME_NUMBER",
    "New mobile number must be different from your registered mobile number",
  ],
  MOBILE_CHANGE_REQUEST_ALREADY_PENDING: [
    "MOBILE_CHANGE_ERR_ALREADY_PENDING",
    "You already have a mobile number change request pending with the CRM",
  ],
  NOT_AUTHORIZED: [
    "MOBILE_CHANGE_ERR_NOT_AUTHORIZED",
    "You are not authorised to perform this action",
  ],
  NOT_A_FACILITY_USER: [
    "MOBILE_CHANGE_ERR_NOT_A_FACILITY_USER",
    "Only facility users can request a mobile number change",
  ],
  FACILITY_NOT_FOUND: [
    "MOBILE_CHANGE_ERR_FACILITY_NOT_FOUND",
    "No facility is linked to your account. Please contact the CRM",
  ],
  MULTIPLE_FACILITIES_FOUND: [
    "MOBILE_CHANGE_ERR_MULTIPLE_FACILITIES",
    "Your account is linked to more than one facility. Please contact the CRM",
  ],
  MOBILE_CHANGE_REQUEST_NOT_PENDING: [
    "MOBILE_CHANGE_ERR_NOT_PENDING",
    "This request has already been processed",
  ],
  MOBILE_CHANGE_REQUEST_NOT_FOUND: [
    "MOBILE_CHANGE_ERR_NOT_FOUND",
    "Mobile number change request not found",
  ],
  HRMS_UPDATE_FAILED: [
    "MOBILE_CHANGE_ERR_HRMS_UPDATE_FAILED",
    "Could not update the mobile number. Please try again",
  ],
  USER_NOT_FOUND: ["MOBILE_CHANGE_ERR_GENERIC", "Something went wrong. Please try again"],
  USERINFO_UUID: ["MOBILE_CHANGE_ERR_GENERIC", "Something went wrong. Please try again"],
};

const GENERIC_ERROR = ["MOBILE_CHANGE_ERR_GENERIC", "Something went wrong. Please try again"] as const;

/** Readable message for a failed _create call. Unknown codes and network failures get a generic message. */
export function mobileChangeErrorMessage(error: unknown, t: (key: string) => string): string {
  const code = (error as { response?: { data?: { Errors?: Array<{ code?: string }> } } })?.response
    ?.data?.Errors?.[0]?.code;
  const [key, fallback] = (code && ERROR_MESSAGES[code]) || GENERIC_ERROR;
  return translateOr(t, key, fallback);
}

/** Mirrors the backend's MobileChangeRequestStatus. Only PENDING can still change. */
export const MOBILE_CHANGE_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  CANCELLED: "CANCELLED",
} as const;

/** How long the "number was updated" note stays on the profile after approval (micro-ui's value). */
export const APPROVED_NOTE_DAYS = 2;

export interface MobileChangeRequestView {
  id?: string;
  /** The requester's name, for the CRM queue. */
  userName?: string;
  facilityId?: string;
  facilityName?: string;
  boundaryCode?: string;
  currentMobileNumber?: string;
  newMobileNumber?: string;
  status?: string;
  /** The CRM's remark, e.g. the rejection reason. */
  comment?: string;
  /** Epoch millis when the CRM (or the user) closed it. */
  actionTime?: number;
  /** Epoch millis when it was raised. */
  createdTime?: number;
  isPending: boolean;
}

interface RawMobileChangeRequest {
  id?: string;
  userName?: string;
  facilityId?: string;
  facilityName?: string;
  boundaryCode?: string;
  currentMobileNumber?: string;
  newMobileNumber?: string;
  status?: string;
  comment?: string;
  actionTime?: number;
  auditDetails?: { createdDate?: number };
}

/** micro-ui's normalizeMobileChangeRequest, limited to the fields the profile and CRM queue use. */
export function toMobileChangeRequestView(request: RawMobileChangeRequest): MobileChangeRequestView {
  return {
    id: request.id,
    userName: request.userName,
    facilityId: request.facilityId,
    facilityName: request.facilityName,
    boundaryCode: request.boundaryCode,
    currentMobileNumber: request.currentMobileNumber,
    newMobileNumber: request.newMobileNumber,
    status: request.status,
    comment: request.comment,
    actionTime: request.actionTime,
    createdTime: request.auditDetails?.createdDate,
    isPending: request.status === MOBILE_CHANGE_STATUS.PENDING,
  };
}

/** The requests in a _search/_create/_cancel response, newest first as the backend sends them. */
export function toMobileChangeRequestViews(response: unknown): MobileChangeRequestView[] {
  const requests = (response as { MobileChangeRequests?: RawMobileChangeRequest[] } | undefined)
    ?.MobileChangeRequests;
  return (requests ?? []).map(toMobileChangeRequestView);
}

/** A page of requests and the total matching the search, as micro-ui's normalizeMobileChangeResponse. */
export function toMobileChangeRequestPage(response: unknown): {
  requests: MobileChangeRequestView[];
  totalCount: number;
} {
  return {
    requests: toMobileChangeRequestViews(response),
    totalCount: (response as { totalCount?: number } | undefined)?.totalCount || 0,
  };
}

/** True when the timestamp is within the last `days` days; a missing timestamp counts as not recent. */
export function isWithinDays(epochMillis: number | undefined, days: number, now = Date.now()): boolean {
  return Boolean(epochMillis) && now - (epochMillis as number) < days * 24 * 60 * 60 * 1000;
}

/** "30-05-2026", the date format the Profile design uses. */
export function formatMobileChangeDate(epochMillis: number | undefined): string {
  if (!epochMillis) {
    return "";
  }
  const date = new Date(epochMillis);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${day}-${month}-${date.getFullYear()}`;
}
