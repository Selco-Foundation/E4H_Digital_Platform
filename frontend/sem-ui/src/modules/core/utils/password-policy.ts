/**
 * MH2-10: the password rule for the forced password change screen.
 * Ported from micro-ui core `utilities/passwordPolicy.js`; keep the two in step.
 *
 * Source of truth - egov-user application.properties (MH2-01):
 *   egov.user.pwd.pattern=((?=.*\d)(?=.*[^A-Za-z0-9\s])(?=\S+$).*$)
 *   egov.user.pwd.pattern.min.length=7
 *   egov.user.pwd.pattern.max.length=15
 *
 * If the backend values change, change them here too. Do NOT rewrite the rule from prose:
 * "special character" means ANY non-alphanumeric character, not a fixed list like @#$%.
 *
 * This is not the profile page's rule (utils/password-validation.ts reads it from MDMS
 * UserProfileValidationConfig); that screen is left as it is.
 */

export const PASSWORD_MIN_LENGTH = 7;
export const PASSWORD_MAX_LENGTH = 15;

// Copied character-for-character from egov.user.pwd.pattern (Java string escaping removed).
// Wrapped in ^...$ because Java's String.matches() is a full match.
const BACKEND_PASSWORD_PATTERN = "((?=.*\\d)(?=.*[^A-Za-z0-9\\s])(?=\\S+$).*$)";
const PASSWORD_REGEX = new RegExp(`^${BACKEND_PASSWORD_PATTERN}$`);

// Individual parts of the same rule, used only to tell the user WHICH part is not met yet.
const HAS_DIGIT = /\d/;
const HAS_SPECIAL = /[^A-Za-z0-9\s]/;
const HAS_WHITESPACE = /\s/;

export interface PasswordRuleCheck {
  key: "length" | "digit" | "special" | "noSpaces";
  labelKey: string;
  fallback: string;
  passed: boolean;
}

/** Each part of the rule and whether `password` meets it, for the live checklist. */
export function getPasswordRuleChecks(password: string | undefined): PasswordRuleCheck[] {
  const value = typeof password === "string" ? password : "";
  return [
    {
      key: "length",
      labelKey: "CORE_FORCE_PWD_RULE_LENGTH",
      fallback: `${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters`,
      passed: value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH,
    },
    {
      key: "digit",
      labelKey: "CORE_FORCE_PWD_RULE_DIGIT",
      fallback: "At least one number",
      passed: HAS_DIGIT.test(value),
    },
    {
      key: "special",
      labelKey: "CORE_FORCE_PWD_RULE_SPECIAL",
      fallback: "At least one special character, e.g. @ # $ % ! _ -",
      passed: HAS_SPECIAL.test(value),
    },
    {
      key: "noSpaces",
      labelKey: "CORE_FORCE_PWD_RULE_NO_SPACES",
      fallback: "No spaces",
      // An empty value has no spaces, but it must not show as "met" before the user types anything.
      passed: value.length > 0 && !HAS_WHITESPACE.test(value),
    },
  ];
}

/** True only when the password satisfies the full backend rule. */
export function isValidPassword(password: unknown): boolean {
  return (
    typeof password === "string" &&
    password.length >= PASSWORD_MIN_LENGTH &&
    password.length <= PASSWORD_MAX_LENGTH &&
    PASSWORD_REGEX.test(password)
  );
}
