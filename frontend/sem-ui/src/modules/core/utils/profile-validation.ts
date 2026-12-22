import { translateOr } from "@/shared";

/** MDMS master micro-ui reads the profile validation rules from (commonUiConfig.UserProfileValidationConfig). */
export const PROFILE_VALIDATION_MDMS_MODULE = "commonUiConfig";
export const PROFILE_VALIDATION_MDMS_MASTER = "UserProfileValidationConfig";

/** micro-ui's default rules (UserProfile's defaultValidationConfig), used until (or unless) MDMS provides them. */
export const DEFAULT_NAME_PATTERN = /^[^"$<>?\\~`!@#%^()+={}\[\]*,:;“”‘’]*$/;
export const DEFAULT_MOBILE_NUMBER_PATTERN = /^[0-9]{10}$/;
export const DEFAULT_PASSWORD_PATTERN = /^([a-zA-Z0-9@#$%]{8,15})$/i;

export interface ProfileValidationConfig {
  name: RegExp;
  mobileNumber: RegExp;
  password: RegExp;
}

export const DEFAULT_PROFILE_VALIDATION_CONFIG: ProfileValidationConfig = {
  name: DEFAULT_NAME_PATTERN,
  mobileNumber: DEFAULT_MOBILE_NUMBER_PATTERN,
  password: DEFAULT_PASSWORD_PATTERN,
};

/**
 * micro-ui's mapConfigToRegExp for one value: "/pattern/flags" keeps its flags,
 * any other string is used as a plain pattern. Returns undefined if it isn't a valid regex.
 */
export function toRegExp(value: unknown): RegExp | undefined {
  if (typeof value !== "string") {
    return undefined;
  }
  try {
    const lastSlashIndex = value.lastIndexOf("/");
    if (value.startsWith("/") && lastSlashIndex > 0) {
      return new RegExp(value.slice(1, lastSlashIndex), value.slice(lastSlashIndex + 1));
    }
    return new RegExp(value);
  } catch {
    return undefined;
  }
}

/** The rules from the UserProfileValidationConfig rows; a missing or broken rule keeps micro-ui's default. */
export function toProfileValidationConfig(rows: unknown[] | undefined): ProfileValidationConfig {
  const first = rows?.[0] as { name?: unknown; mobileNumber?: unknown; password?: unknown } | undefined;
  return {
    name: toRegExp(first?.name) ?? DEFAULT_NAME_PATTERN,
    mobileNumber: toRegExp(first?.mobileNumber) ?? DEFAULT_MOBILE_NUMBER_PATTERN,
    password: toRegExp(first?.password) ?? DEFAULT_PASSWORD_PATTERN,
  };
}

/** The password rule from the UserProfileValidationConfig rows, or micro-ui's default. */
export function toPasswordPattern(rows: unknown[] | undefined): RegExp {
  return toProfileValidationConfig(rows).password;
}

/** micro-ui's setUserName check, run as the name is typed: letters and spaces, 1-50 characters. */
export function isProfileNameValidWhileTyping(value: string): boolean {
  return /^[a-zA-Z ]+$/i.test(value) && value.length > 0 && value.length <= 50;
}

/** micro-ui's updateProfile name check, run on Save against the MDMS name rule. */
export function isProfileNameValidOnSave(value: string, namePattern: RegExp): boolean {
  return namePattern.test(value) && value !== "" && value.length <= 50 && value.length >= 1;
}

/** micro-ui's email check, both while typing and on Save: empty, or contains "@" and ".". */
export function isProfileEmailValid(value: string): boolean {
  return !value.length || (value.includes("@") && value.includes("."));
}

/** As micro-ui: the backend's Errors[0].description, else the generic password-update error. */
export function changePasswordErrorMessage(error: unknown, t: (key: string) => string): string {
  const description = (
    error as { response?: { data?: { Errors?: Array<{ description?: string }> } } }
  )?.response?.data?.Errors?.[0]?.description;
  return (
    description ||
    translateOr(t, "CORE_COMMON_PROFILE_UPDATE_ERROR_WITH_PASSWORD", "Failed to update password")
  );
}
