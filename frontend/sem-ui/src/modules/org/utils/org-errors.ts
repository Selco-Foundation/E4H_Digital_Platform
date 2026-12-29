import { extractApiErrorMessage, translateOr } from "@/shared";
import type { TFunction } from "i18next";

const PASSWORD_INVALID = ["ORG_USER_PWD_ERR_INVALID", "The password does not meet the password rules"] as const;
const ADMIN_UNRESOLVED = [
  "ORG_USER_ERR_ADMIN_UNRESOLVED",
  "Your account is not linked to exactly one organisation, so this can't be done. Please contact support.",
] as const;

const ORG_NOT_ACTIVE = [
  "ORG_USER_ERR_ORG_NOT_ACTIVE",
  "Users can't be added while the organisation is inactive or suspended.",
] as const;

/** vendor-registry's error codes that have their own message. Matched on the code: its messages may be reworded. */
const ERROR_LABELS: Record<string, readonly [key: string, fallback: string]> = {
  INVALID_PWD_LENGTH: PASSWORD_INVALID,
  INVALID_PWD_PATTERN: PASSWORD_INVALID,
  PASSWORD_SET_OUT_OF_SCOPE: ["ORG_USER_ERR_PWD_OUT_OF_SCOPE", "You are not allowed to set a password for this user."],
  VENDOR_ADMIN_UNRESOLVED: ADMIN_UNRESOLVED,
  ORG_ADMIN_UNRESOLVED: ADMIN_UNRESOLVED,
  USER_MISMATCH: [
    "ORG_USER_ERR_USER_MISMATCH",
    "This user's details have changed. Close the form, reload the page and try again.",
  ],
  USER_RECORD_MASKED: [
    "ORG_USER_ERR_RECORD_MASKED",
    "The password could not be set. Other changes may have been saved. Please contact support.",
  ],
  PWD_DERIVATION_FAILED: [
    "ORG_USER_ERR_PWD_DERIVATION",
    "A password could not be made from the mobile number. Enter a password for the user.",
  ],
  USER_OUT_OF_SCOPE: [
    "ORG_USER_ERR_USER_OUT_OF_SCOPE",
    "A user with this mobile number already exists and does not work in any jurisdiction you administer.",
  ],
  ORG_NOT_ACTIVE,
};

/** Why Add User is off for an organisation that isn't active. */
export function orgNotActiveText(t: TFunction): string {
  return translateOr(t, ORG_NOT_ACTIVE[0], ORG_NOT_ACTIVE[1]);
}

function errorCodes(error: unknown): unknown[] {
  const errors = (error as { response?: { data?: { Errors?: unknown } } })?.response?.data?.Errors;
  return Array.isArray(errors) ? errors.map((entry) => entry?.code) : [];
}

/** Whether the API refused to let this admin set this user's password. */
export function isPasswordOutOfScope(error: unknown): boolean {
  return errorCodes(error).includes("PASSWORD_SET_OUT_OF_SCOPE");
}

/** Why a save failed: our message for a known error code, else the API's own, else a general one. */
export function orgSaveErrorText(t: TFunction, error: unknown): string {
  const codes = errorCodes(error);
  const label = codes.flatMap((code) => (typeof code === "string" && ERROR_LABELS[code] ? [ERROR_LABELS[code]] : []))[0];

  return label
    ? translateOr(t, label[0], label[1])
    : (extractApiErrorMessage(error) ??
        translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."));
}
