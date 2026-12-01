/**
 * Source of truth - egov-user application.properties:
 *   egov.user.pwd.pattern=((?=.*\d)(?=.*[^A-Za-z0-9\s])(?=\S+$).*$)
 *   egov.user.pwd.pattern.min.length=7
 *   egov.user.pwd.pattern.max.length=15
 *
 * Do NOT rewrite the rule from prose: "special character" means ANY non-alphanumeric character,
 * not a fixed list like @#$%.
 *
 */

export const PASSWORD_MIN_LENGTH = 7;
export const PASSWORD_MAX_LENGTH = 15;

// Copied character-for-character from egov.user.pwd.pattern (Java string escaping removed).
const BACKEND_PASSWORD_PATTERN = "((?=.*\\d)(?=.*[^A-Za-z0-9\\s])(?=\\S+$).*$)";
const PASSWORD_REGEX = new RegExp(`^${BACKEND_PASSWORD_PATTERN}$`);

/** True only when the password satisfies the full backend rule. */
export const isValidPassword = (password) =>
  typeof password === "string" &&
  password.length >= PASSWORD_MIN_LENGTH &&
  password.length <= PASSWORD_MAX_LENGTH &&
  PASSWORD_REGEX.test(password);
