import { translateOr } from "@/shared";

/** MDMS master micro-ui reads the profile validation rules from (commonUiConfig.UserProfileValidationConfig). */
export const PROFILE_VALIDATION_MDMS_MODULE = "commonUiConfig";
export const PROFILE_VALIDATION_MDMS_MASTER = "UserProfileValidationConfig";

/** micro-ui's default password rule, used until (or unless) MDMS provides one. */
export const DEFAULT_PASSWORD_PATTERN = /^([a-zA-Z0-9@#$%]{8,15})$/i;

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

/** The password rule from the UserProfileValidationConfig rows, or micro-ui's default. */
export function toPasswordPattern(rows: unknown[] | undefined): RegExp {
  const first = rows?.[0] as { password?: unknown } | undefined;
  return toRegExp(first?.password) ?? DEFAULT_PASSWORD_PATTERN;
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
