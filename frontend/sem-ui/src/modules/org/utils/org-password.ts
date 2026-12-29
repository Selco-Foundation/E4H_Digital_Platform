import { isValidPassword, translateOr } from "@/shared";
import type { TFunction } from "i18next";

export interface PasswordPairError {
  field: "password" | "confirmPassword";
  message: string;
}

/**
 * The error to show for an optional password and its confirmation, or null when they are fine. Both
 * blank is fine. Values are checked as typed, never trimmed, so a space is refused by the rule instead
 * of silently changing the password the admin hands over.
 */
export function getPasswordPairError(t: TFunction, password: string, confirmPassword: string): PasswordPairError | null {
  if (!password && !confirmPassword) return null;
  if (!password) {
    return {
      field: "password",
      message: translateOr(t, "ORG_USER_PWD_ERR_PASSWORD_REQUIRED", "Enter the password, or clear Confirm Password"),
    };
  }
  if (!isValidPassword(password)) {
    return {
      field: "password",
      message: translateOr(t, "ORG_USER_PWD_ERR_INVALID", "The password does not meet the password rules"),
    };
  }
  if (!confirmPassword) {
    return {
      field: "confirmPassword",
      message: translateOr(t, "ORG_USER_PWD_ERR_CONFIRM_REQUIRED", "Re-enter the password to confirm it"),
    };
  }
  if (password !== confirmPassword) {
    return {
      field: "confirmPassword",
      message: translateOr(t, "ORG_USER_PWD_ERR_MISMATCH", "Password and confirm password do not match"),
    };
  }
  return null;
}

/** The text under a password box: what leaving it blank does, then the rules. */
export function passwordHint(t: TFunction, isEditing: boolean): string {
  const blank = isEditing
    ? translateOr(t, "ORG_USER_PWD_HINT_EDIT", "Leave blank to keep the current password.")
    : translateOr(
        t,
        "ORG_USER_PWD_HINT_CREATE",
        "Optional. Leave blank and a password will be made from the user's name and mobile number and emailed to them.",
      );
  const rules = translateOr(
    t,
    "ORG_USER_PWD_RULES",
    "7 to 15 characters, with at least one number and one special character (e.g. @ # $ % ! _ -) and no spaces.",
  );
  return `${blank} ${rules}`;
}
