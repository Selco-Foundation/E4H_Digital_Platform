import { Request } from "@egovernments/digit-ui-libraries";

/**
 * Backend contract (egov-user PasswordController `/password/_update`):
 *   POST /user/password/_update?tenantId=<tenant>
 *   { RequestInfo: { authToken, userInfo }, existingPassword, newPassword, tenantId, type }
 *   - The username is NOT in the body: egov-user reads it from RequestInfo.userInfo.userName,
 *     which is why `userService: true` is required below.
 */

// Same value as Urls.ChangePassword1 in packages/libraries/src/services/atoms/urls.js.
const UPDATE_PASSWORD_URL = "/user/password/_update";

// Same value as Urls.UserSearch in packages/libraries/src/services/atoms/urls.js.
const USER_SEARCH_URL = "/user/_search";

const POLICY_ERROR_CODES = ["INVALID_PWD_LENGTH", "INVALID_PWD_PATTERN"];

/** Error carrying a localisation key for the screen, plus the backend's own text if it sent one. */
const createPasswordError = (i18nKey, backendMessage) => {
  const error = new Error(backendMessage || i18nKey);
  error.i18nKey = i18nKey;
  error.backendMessage = backendMessage || null;
  return error;
};

/**
 * Turns any failure into a PasswordError.
 * egov-user answers in one of two shapes:
 *   - tracer:  { Errors: [{ code, message, description }] }
 *   - legacy:  { error: { code, message, fields: [{ code, message }] } }
 */
const toPasswordError = (err) => {
  const data = err?.response?.data;
  if (!data) {
    // No response: the request never reached the server (offline, timeout, CORS...).
    return createPasswordError("CORE_FORCE_PWD_ERR_GENERIC");
  }

  const tracerError = data?.Errors?.[0];
  const legacyError = data?.error?.fields?.[0] || data?.error;
  const code = tracerError?.code || legacyError?.code || "";
  const message = tracerError?.message || tracerError?.description || legacyError?.message || "";

  // Policy failure.
  if (POLICY_ERROR_CODES.includes(code)) return createPasswordError("CORE_FORCE_PWD_ERR_INVALID");

  // Wrong current password: egov-user throws PasswordMismatchException("Invalid username or password").
  if (code.includes("PasswordMismatch") || /invalid username or password/i.test(message)) {
    return createPasswordError("CORE_FORCE_PWD_ERR_CURRENT_WRONG");
  }

  return createPasswordError("CORE_FORCE_PWD_ERR_GENERIC", message);
};

export const PasswordService = {
  /**
   * Changes the signed-in user's password.
   * Resolves on success; rejects with an Error that has `i18nKey` (and maybe `backendMessage`).
   */
  updatePassword: async ({ existingPassword, newPassword, tenantId, type = "EMPLOYEE" }) => {
    try {
      return await Request({
        url: UPDATE_PASSWORD_URL,
        method: "POST",
        auth: true,
        userService: true,
        params: { tenantId },
        data: { existingPassword, newPassword, tenantId, type },
      });
    } catch (err) {
      throw toPasswordError(err);
    }
  },

  /**
   * the signed-in user's own egov-user record, read for `pwdExpiryDate` 
   * (puts the first-login flag here; it is not on the login response).
   *   POST /user/_search  { RequestInfo, tenantId, uuid: [uuid] }  ->  { user: [...] }
   * Resolves with the matching user, or undefined when none matched. Rejects on any failure; the
   * caller (utilities/passwordChangeRequired.js) decides what that means.
   */
  searchUserByUuid: async ({ tenantId, uuid }) => {
    const response = await Request({
      url: USER_SEARCH_URL,
      method: "POST",
      auth: true,
      userService: true,
      data: { tenantId, uuid: [uuid] },
    });
    return (response?.user || []).find((user) => user?.uuid === uuid);
  },
};
