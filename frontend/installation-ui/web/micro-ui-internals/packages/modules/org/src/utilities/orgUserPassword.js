import { isValidPassword } from "./passwordPolicy";
import { getOrgUserPasswordLabel } from "../components/OrganizationDetails/OrganizationUserTable/orgUserPasswordLabels";
import { PASSWORD_ROW_STYLE } from "../components/FormComposer/PasswordInput";

/**
 * the optional Password + Confirm Password on the org user form.
 *
 * There is no reset endpoint : the password is `user.password` on the SAME
 * `/organisation/v1/user/_create` and `/_update` calls the form already makes. "Reset password" on
 * a row only opens the edit form with these fields focused - one form, one submit path, one set of
 * validation.
 *
 *   create, blank -> the backend makes one from the user's name + mobile number and emails it
 *   edit,   blank -> the password is left as it is (blank never clears a password)
 *   either typed  -> both must be filled, match, and pass 
 *
 * The password is never pre-filled from a fetched user and never echoed back after a save.
 */

export const PASSWORD_FIELD = "password";
export const CONFIRM_PASSWORD_FIELD = "confirmPassword";

// Where the _create / _update response says whether the credentials email went out (top level of
// the response). true = queued, false = the save worked but the mail failed, absent = no password
// was set (an update without one).
const EMAIL_SENT_FIELD = "credentialsEmailSent";

// The API refuses a password it may not set with this code (who may set whose: orgAdminRoles.js).
export const PASSWORD_OUT_OF_SCOPE_CODE = "PASSWORD_SET_OUT_OF_SCOPE";

// Error codes the org user _create / _update calls can return , and the label to
// show for each. Matched on the CODE, never the message: the backend may still reword messages.
// Any other code keeps the screen's existing behaviour (the backend message, or the generic one).
const ORG_USER_ERROR_LABELS = {
  INVALID_PWD_LENGTH: "ORG_USER_PWD_ERR_INVALID",
  INVALID_PWD_PATTERN: "ORG_USER_PWD_ERR_INVALID",
  [PASSWORD_OUT_OF_SCOPE_CODE]: "ORG_USER_ERR_PWD_OUT_OF_SCOPE",
  VENDOR_ADMIN_UNRESOLVED: "ORG_USER_ERR_ADMIN_UNRESOLVED",
  ORG_ADMIN_UNRESOLVED: "ORG_USER_ERR_ADMIN_UNRESOLVED",
  USER_MISMATCH: "ORG_USER_ERR_USER_MISMATCH",
  USER_RECORD_MASKED: "ORG_USER_ERR_RECORD_MASKED",
  PWD_DERIVATION_FAILED: "ORG_USER_ERR_PWD_DERIVATION",
  USER_OUT_OF_SCOPE: "ORG_USER_ERR_USER_OUT_OF_SCOPE",
  ORG_NOT_ACTIVE: "ORG_USER_ERR_ORG_NOT_ACTIVE",
};
// -------------------------------------------------------------------------------------------------

/**
 * The error to show for the pair, or null when it is fine. Both empty is valid and must not block
 * submit. Values are checked exactly as typed - never trimmed - so a space is rejected by the rule
 * instead of silently changing the password the admin hands over.
 */
export const getPasswordPairError = (password, confirmPassword) => {
  const pwd = typeof password === "string" ? password : "";
  const confirm = typeof confirmPassword === "string" ? confirmPassword : "";
  if (!pwd && !confirm) return null;
  if (!pwd) return { field: PASSWORD_FIELD, key: "ORG_USER_PWD_ERR_PASSWORD_REQUIRED" };
  if (!isValidPassword(pwd)) return { field: PASSWORD_FIELD, key: "ORG_USER_PWD_ERR_INVALID" };
  if (!confirm) return { field: CONFIRM_PASSWORD_FIELD, key: "ORG_USER_PWD_ERR_CONFIRM_REQUIRED" };
  if (pwd !== confirm) return { field: CONFIRM_PASSWORD_FIELD, key: "ORG_USER_PWD_ERR_MISMATCH" };
  return null;
};

/**
 * FormComposerV2 field configs for the pair (appended to the user form's body).
 *
 * `getValues` returns the form's current values: react-hook-form 6 gives `validate` only the
 * field's own value, and each field has to look at the other one. Each validator reports only
 * errors that belong to its own field, so a message never shows under the wrong box.
 */
export const getPasswordFieldsConfig = ({ t, isEdit, getValues }) => {
  const label = (key) => getOrgUserPasswordLabel(t, key);
  const validateField = (field) => (value) => {
    const values = (typeof getValues === "function" && getValues()) || {};
    const error = getPasswordPairError(
      field === PASSWORD_FIELD ? value : values[PASSWORD_FIELD],
      field === CONFIRM_PASSWORD_FIELD ? value : values[CONFIRM_PASSWORD_FIELD]
    );
    return error && error.field === field ? label(error.key) : true;
  };

  return [
    {
      inline: true,
      // Already-resolved text (not a key): FormComposer runs t() on it, which returns it unchanged,
      // so the English fallback shows until the rainmaker-org keys are uploaded.
      label: label("ORG_USER_PASSWORD"),
      isMandatory: false,
      key: PASSWORD_FIELD,
      // A password box with the show/hide eye (components/FormComposer/PasswordInput.js).
      type: "component",
      component: "ORGPasswordInput",
      customProps: {
        name: PASSWORD_FIELD,
        hint: `${label(isEdit ? "ORG_USER_PWD_HINT_EDIT" : "ORG_USER_PWD_HINT_CREATE")} ${label("ORG_USER_PWD_RULES")}`,
        validate: validateField(PASSWORD_FIELD),
      },
      populators: {
        name: PASSWORD_FIELD,
        customStyle: PASSWORD_ROW_STYLE,
        validation: { customValidation: validateField(PASSWORD_FIELD) },
      },
    },
    {
      inline: true,
      label: label("ORG_USER_CONFIRM_PASSWORD"),
      isMandatory: false,
      key: CONFIRM_PASSWORD_FIELD,
      type: "component",
      component: "ORGPasswordInput",
      customProps: { name: CONFIRM_PASSWORD_FIELD, validate: validateField(CONFIRM_PASSWORD_FIELD) },
      populators: {
        name: CONFIRM_PASSWORD_FIELD,
        customStyle: PASSWORD_ROW_STYLE,
        validation: { customValidation: validateField(CONFIRM_PASSWORD_FIELD) },
      },
    },
  ];
};

/** `{ password }` to spread into the request's `user` when one was typed, else nothing. */
export const getPasswordPayload = (formData) =>
  typeof formData?.[PASSWORD_FIELD] === "string" && formData[PASSWORD_FIELD] ? { password: formData[PASSWORD_FIELD] } : {};

/** Every error code in a failed call's DIGIT error body ({ Errors: [{ code, message }] }). */
const getErrorCodes = (error) => {
  const errors = error?.response?.data?.Errors;
  return (Array.isArray(errors) ? errors : []).map((entry) => entry?.code).filter(Boolean);
};

/** True when the failed call's errors include `code`. */
export const hasOrgUserErrorCode = (error, code) => getErrorCodes(error).includes(code);

/**
 * The message for a failed org user _create / _update when its error code is one we know, else null
 * (the caller then falls back to what it showed before).
 */
export const getOrgUserErrorMessage = (t, error) => {
  const code = getErrorCodes(error).find((errorCode) => ORG_USER_ERROR_LABELS[errorCode]);
  return code ? getOrgUserPasswordLabel(t, ORG_USER_ERROR_LABELS[code]) : null;
};

/** true / false when the backend said whether the credentials email went out; null when it did not. */
const readEmailSent = (response) => {
  // No `??`: the app's webpack 4 cannot parse it (microbundle leaves it in the modern build).
  const candidates = [response?.[EMAIL_SENT_FIELD], response?.OrganizationUser?.[EMAIL_SENT_FIELD], response?.organizationUser?.[EMAIL_SENT_FIELD]];
  const value = candidates.find((candidate) => candidate !== undefined && candidate !== null);
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return null;
};

// A failed email leaves the admin something to do, so it stays up long enough to read.
const EMAIL_FAILED_TOAST_MS = 10000;

/**
 * The toast to show after a successful save, or null to keep the screen's existing success toast.
 *   create        -> emailed / email failed, only when the backend reports it
 *   edit + pwd    -> emailed / email failed, or a neutral "password reset" when not reported
 *   edit, no pwd  -> null (nothing about passwords happened)
 */
export const getPasswordResultToast = ({ t, isCreate, passwordSent, response }) => {
  if (!isCreate && !passwordSent) return null;
  const label = (key) => getOrgUserPasswordLabel(t, key);
  const emailSent = readEmailSent(response);
  if (emailSent === false) {
    return {
      key: "warning",
      label: label(isCreate ? "ORG_USER_CREATED_EMAIL_FAILED" : "ORG_USER_PWD_RESET_EMAIL_FAILED"),
      duration: EMAIL_FAILED_TOAST_MS,
    };
  }
  if (isCreate) return emailSent === true ? { key: "success", label: label("ORG_USER_CREATED_EMAILED") } : null;
  return { key: "success", label: label(emailSent === true ? "ORG_USER_PWD_RESET_EMAILED" : "ORG_USER_PWD_RESET_SUCCESS") };
};
