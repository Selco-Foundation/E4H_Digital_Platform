import { FormComposerV2, Toast } from "@egovernments/digit-ui-components";
import { OTPInput } from "@egovernments/digit-ui-react-components";
import PropTypes from "prop-types";
import React, { Fragment, useCallback, useEffect, useRef, useState } from "react";
import useInterval from "../../../hooks/useInterval";
import { OtpLoginService } from "../../../services/OtpLoginService";
import {
  MOBILE_INPUT_MAX_LENGTH,
  OTP_LENGTH,
  formatCountdown,
  formatRoleCode,
  isCompleteOtp,
  isValidMobile,
  maskMobile,
  normalizeMobile,
  sanitizeMobileInput,
  sanitizeOtp,
  summarizeRoles,
} from "../../../utilities/otpLogin";

/*
 * Ported from micro-ui (core/src/pages/employee/Login/OtpLogin.js). The flow and the edge cases
 * are the same; only the look follows this app: every step is a FormComposerV2 card like the
 * password form, and messages are Toasts like the rest of this login page.
 */

const STEP_MOBILE = "mobile";
const STEP_OTP = "otp";
const STEP_ACCOUNT = "account";

const MOBILE_FIELD = "mobileNumber";

// Below this many seconds the account-selection countdown turns red.
const TICKET_WARNING_SECONDS = 20;

// Role labels shown per account row before "+N more" (the full list is in the hover tooltip).
const MAX_ROLES_SHOWN = 2;

// Same orange as this app's buttons and "Forgot Password??" link.
const PRIMARY_COLOR = "#C84C0E";
const PRIMARY_TINT = "rgba(200, 76, 14, 0.06)"; // PRIMARY_COLOR at 6%: selected-row background
const TEXT_SECONDARY = "#505A5F";
const BORDER_COLOR = "#D6D5D4";
const ERROR_COLOR = "#D4351C";

// The login CSS styles every `.digit-header-content` in the form panel (which wraps FormComposerV2's
// `text`) as the big blue title, so the helper line sets its own text style, as forcedChangePassword does.
const HELPER_TEXT_STYLE = { fontSize: "14px", lineHeight: "20px", fontWeight: 400, color: TEXT_SECONDARY, margin: "4px 0 12px", textAlign: "center" };

// One line that ends in "…" instead of widening the card.
const singleLine = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

// The look of the card's "Forgot Password??" link (primary-label-btn), as a real button.
const linkButtonStyle = { background: "transparent", border: "none", fontFamily: "inherit", fontSize: "inherit", margin: 0, padding: 0 };

/** Converts a thrown LoginError (see services/OtpLoginService.js) into { key, fallback } for rendering. */
const messageFromError = (err) => ({
  key: err?.i18nKey || "ERR_SOMETHING_WENT_WRONG",
  fallback: err?.fallback || "Something went wrong. Please try again.",
});

/** Whole seconds left until `timestamp` (ms), never negative. */
const secondsUntil = (timestamp, now) => Math.max(0, Math.ceil((timestamp - now) / 1000));

/** Same key pattern the rest of the app uses for tenant names (e.g. TENANT_TENANTS_RJ). */
const tenantI18nKey = (tenantId) => `TENANT_TENANTS_${String(tenantId).replace(/\./g, "_").toUpperCase()}`;

/** Consent checkboxes store their value under the field's name ("check", "touCheck"). */
const consentFieldName = (field) => field?.populators?.name || field?.key;

// FormComposerV2 resets the form whenever `defaultValues` gets a new identity, so the OTP and
// account steps share this one empty object.
const NO_DEFAULT_VALUES = {};

/**
 * Starting values of the mobile step: the number typed before (kept after "Change mobile number")
 * and the consent checkboxes' own defaults (already-remembered consent stays ticked).
 */
const buildMobileDefaults = (mobile, consentFields) => ({
  [MOBILE_FIELD]: mobile,
  ...Object.fromEntries(
    consentFields
      .filter((field) => field?.populators?.defaultValue !== undefined)
      .map((field) => [consentFieldName(field), field.populators.defaultValue])
  ),
});

/** OTP boxes plus the resend timer / link. Drawn by FormComposerV2 under the "Enter OTP *" label. */
const OtpField = ({ tf, otp, onChange, resendSecondsLeft, onResend, isResending, disabled }) => (
  <Fragment>
    <OTPInput length={OTP_LENGTH} value={otp} onChange={onChange} />
    <div style={{ margin: "12px 0 0" }}>
      {resendSecondsLeft > 0 ? (
        <span style={{ color: TEXT_SECONDARY, fontSize: "14px" }}>
          {tf("CORE_LOGIN_RESEND_OTP_IN", "Resend OTP in")} {resendSecondsLeft}s
        </span>
      ) : (
        <button type="button" className="primary-label-btn" onClick={onResend} disabled={disabled} style={linkButtonStyle}>
          {isResending ? tf("CORE_LOGIN_SENDING_OTP", "Sending OTP...") : tf("CORE_LOGIN_RESEND_OTP", "Resend OTP")}
        </button>
      )}
    </div>
  </Fragment>
);

/** The linked accounts as a radio group, plus the ticket countdown. */
const AccountField = ({ tf, accounts, selectedKey, onSelect, disabled, ticketExpiresAt, ticketSecondsLeft }) => {
  const showTenant = new Set(accounts.map((account) => account.tenantId)).size > 1;

  return (
    <Fragment>
      {/* A real radio group: arrow keys move between accounts and screen readers announce "1 of 3". */}
      <fieldset style={{ border: "none", margin: 0, padding: 0, minWidth: 0, width: "100%" }} disabled={disabled}>
        <legend style={{ position: "absolute", left: "-9999px" }}>{tf("CORE_LOGIN_SELECT_ACCOUNT", "Select account")}</legend>
        {accounts.map((account) => {
          const isSelected = account.key === selectedKey;
          // Translation when one exists, otherwise "AMC_REVIEWER" -> "AMC Reviewer".
          const roleLabels = account.roleCodes.map((code) => tf(`ACCESSCONTROL_ROLES_ROLES_${code}`, formatRoleCode(code)));
          const tenantLabel = showTenant ? tf(tenantI18nKey(account.tenantId), account.tenantId) : "";
          const details = [summarizeRoles(roleLabels, MAX_ROLES_SHOWN), tenantLabel].filter(Boolean).join(" · ");
          const allDetails = [roleLabels.join(", "), tenantLabel].filter(Boolean).join(" · ");

          return (
            <label
              key={account.key}
              title={allDetails} // full role list on hover; the row itself stays one line
              style={{
                alignItems: "flex-start",
                background: isSelected ? PRIMARY_TINT : "transparent",
                border: `1px solid ${isSelected ? PRIMARY_COLOR : BORDER_COLOR}`,
                borderRadius: "4px",
                cursor: disabled ? "default" : "pointer",
                display: "flex",
                gap: "10px",
                marginBottom: "8px",
                padding: "8px 12px",
              }}
            >
              <input
                type="radio"
                name="employee-otp-account"
                value={account.key}
                checked={isSelected}
                onChange={() => onSelect(account.key)}
                style={{ accentColor: PRIMARY_COLOR, flexShrink: 0, margin: "3px 0 0" }}
              />
              {/* minWidth 0 lets the text shrink and end in "…" instead of widening the card. */}
              <span style={{ display: "flex", flex: 1, flexDirection: "column", gap: "2px", minWidth: 0 }}>
                {/* Names can repeat across accounts, so the username leads; the name follows in grey. */}
                <span style={{ ...singleLine, fontSize: "15px", lineHeight: "20px" }}>
                  <strong>{account.userName}</strong>
                  {account.name && <span style={{ color: TEXT_SECONDARY }}> · {account.name}</span>}
                </span>
                {details && <span style={{ ...singleLine, color: TEXT_SECONDARY, fontSize: "13px", lineHeight: "18px" }}>{details}</span>}
              </span>
            </label>
          );
        })}
      </fieldset>

      {/* Quiet until the last 20 seconds, then red. Shown only when the backend sent a validity. */}
      {ticketExpiresAt > 0 && (
        <p
          style={{
            color: ticketSecondsLeft <= TICKET_WARNING_SECONDS ? ERROR_COLOR : TEXT_SECONDARY,
            fontSize: "13px",
            margin: "0 0 4px",
            textAlign: "right",
          }}
        >
          {tf("CORE_LOGIN_CHOOSE_WITHIN", "Expires in")} {formatCountdown(ticketSecondsLeft)}
        </p>
      )}
    </Fragment>
  );
};

/**
 * Employee login with mobile number + OTP, in up to three steps:
 *
 *   1. Mobile   -> POST /user/otp-login/v1/_send
 *   2. OTP      -> POST /user/otp-login/v1/_verify  (returns a login ticket + linked accounts)
 *   3. Account  -> only when the number is linked to more than one account;
 *                  with a single account the login happens straight after step 2.
 *   Then        -> POST /user/oauth/token with the chosen account and the ticket.
 *
 * Kept OUT of this component:
 *  - API details -> services/OtpLoginService.js
 *  - what happens after login (session, login report, HRMS lookup, redirect) -> login.js via
 *    onAuthenticated, so password and OTP login share one post-login path.
 */
const OtpLogin = ({ tf, onAuthenticated, header, consentFields, className, cardClassName }) => {
  const [step, setStep] = useState(STEP_MOBILE);
  const [mobileInput, setMobileInput] = useState("");
  // Stable between renders (see NO_DEFAULT_VALUES); rebuilt only when the mobile step is shown again.
  const [mobileDefaults, setMobileDefaults] = useState(() => buildMobileDefaults("", consentFields));
  const [consentAccepted, setConsentAccepted] = useState(consentFields.length === 0);
  const [sentTo, setSentTo] = useState(""); // normalized number the current OTP was sent to
  const [otp, setOtp] = useState("");
  const [otpValiditySeconds, setOtpValiditySeconds] = useState(0);
  const [accounts, setAccounts] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [pending, setPending] = useState(null); // "send" | "resend" | "verify" | "login" | null
  const [toast, setToast] = useState(null); // { id, type: "error" | "success", text }
  const toastId = useRef(0);

  /*
   * Timers are stored as end timestamps, not counters, because browsers slow
   * down intervals in background tabs. `now` is refreshed every second only
   * while a timer is running, which re-renders the countdowns.
   */
  const [now, setNow] = useState(() => Date.now());
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [ticketExpiresAt, setTicketExpiresAt] = useState(0);

  // The login ticket is a short-lived password: kept in memory only, never in state
  // shown on screen, storage, or logs, and wiped as soon as it is used or expires.
  const loginTicketRef = useRef("");

  /*
   * Every request gets an id. "Change number" or a newer request bumps the id,
   * so a slow response from an older request is ignored instead of overwriting
   * the current screen.
   */
  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(
    () => () => {
      isMountedRef.current = false;
      loginTicketRef.current = "";
    },
    []
  );

  const resendSecondsLeft = secondsUntil(resendAvailableAt, now);
  const ticketSecondsLeft = secondsUntil(ticketExpiresAt, now);
  const timerRunning = resendSecondsLeft > 0 || (step === STEP_ACCOUNT && ticketExpiresAt > 0);

  useInterval(() => setNow(Date.now()), timerRunning ? 1000 : null);

  /* ------------------------------ Helpers ------------------------------- */

  // The Toast closes itself after a few seconds and restarts that timer whenever `onClose` changes,
  // so the handler keeps the same identity across renders (the countdowns re-render every second).
  const closeToast = useCallback(() => setToast(null), []);

  // A new id per message remounts the Toast, so every message gets its full display time.
  const showToast = (type, message) => {
    toastId.current += 1;
    setToast({ id: toastId.current, type, text: tf(message.key, message.fallback) });
  };

  const showError = (message) => showToast("error", message);

  const startRequest = (kind) => {
    requestIdRef.current += 1;
    setPending(kind);
    setToast(null);
    return requestIdRef.current;
  };

  const isCurrentRequest = (id) => isMountedRef.current && id === requestIdRef.current;

  const clearTicket = () => {
    loginTicketRef.current = "";
    setTicketExpiresAt(0);
    setAccounts([]);
    setSelectedKey("");
  };

  /**
   * Sends the user back to the OTP step with "Resend OTP" available at once.
   * Used when the ticket expired or the token call failed: the OTP was already
   * used, so a new one is needed.
   */
  const restartFromOtp = (message) => {
    clearTicket();
    setOtp("");
    setStep(STEP_OTP);
    setResendAvailableAt(0);
    setNow(Date.now());
    showError(message);
    setPending(null);
  };

  /* ---------------------------- Step 1: mobile ---------------------------- */

  // FormComposerV2 calls this on every render with a fresh object, so state is only
  // updated when a value actually changed - otherwise React would re-render forever.
  const onMobileFormValueChange = (setValue, formData) => {
    const typed = formData?.[MOBILE_FIELD] || "";
    // Only characters a person would type in a phone number, so letters never appear in the field.
    const cleaned = sanitizeMobileInput(typed);
    if (cleaned !== typed) setValue(MOBILE_FIELD, cleaned);
    if (cleaned !== mobileInput) setMobileInput(cleaned);

    const accepted = consentFields.every((field) => formData?.[consentFieldName(field)] === true);
    if (accepted !== consentAccepted) setConsentAccepted(accepted);
  };

  const applySendResult = ({ resendAfterSeconds, otpValiditySeconds: validity }) => {
    const current = Date.now();
    setNow(current);
    setResendAvailableAt(current + resendAfterSeconds * 1000);
    setOtpValiditySeconds(validity);
  };

  const handleSendOtp = async (formData) => {
    if (pending || !consentAccepted) return; // blocks double submit (double click or Enter + click)

    const mobile = normalizeMobile(formData?.[MOBILE_FIELD] || mobileInput);
    if (!isValidMobile(mobile)) {
      showError({ key: "ERR_INVALID_MOBILE_NUMBER", fallback: "Enter a valid 10-digit mobile number." });
      return;
    }

    const requestId = startRequest("send");
    try {
      const result = await OtpLoginService.sendLoginOtp(mobile);
      if (!isCurrentRequest(requestId)) return;
      setSentTo(mobile);
      setOtp("");
      applySendResult(result);
      setStep(STEP_OTP);
      setPending(null);
    } catch (err) {
      if (!isCurrentRequest(requestId)) return;
      showError(messageFromError(err));
      setPending(null);
    }
  };

  /* ----------------------------- Step 2: OTP ------------------------------ */

  const handleOtpChange = (value) => {
    setOtp(sanitizeOtp(value, OTP_LENGTH));
  };

  const handleResendOtp = async () => {
    if (pending || resendSecondsLeft > 0 || !sentTo) return;

    const requestId = startRequest("resend");
    try {
      const result = await OtpLoginService.sendLoginOtp(sentTo);
      if (!isCurrentRequest(requestId)) return;
      setOtp(""); // the old OTP is no longer valid
      applySendResult(result);
      showToast("success", { key: "CORE_LOGIN_OTP_RESENT", fallback: "A new OTP has been sent." });
      setPending(null);
    } catch (err) {
      if (!isCurrentRequest(requestId)) return;
      showError(messageFromError(err));
      setPending(null);
    }
  };

  const handleVerifyOtp = async () => {
    if (pending) return;

    if (!isCompleteOtp(otp, OTP_LENGTH)) {
      showError({ key: "ERR_ENTER_COMPLETE_OTP", fallback: `Enter the ${OTP_LENGTH}-digit OTP.` });
      return;
    }

    const requestId = startRequest("verify");
    let result;
    try {
      result = await OtpLoginService.verifyLoginOtp(sentTo, otp);
    } catch (err) {
      if (!isCurrentRequest(requestId)) return;
      showError(messageFromError(err));
      setOtp(""); // let the user type a fresh OTP straight away
      setPending(null);
      return;
    }
    if (!isCurrentRequest(requestId)) return;

    loginTicketRef.current = result.loginTicket;
    const current = Date.now();
    // 0 = the backend sent no validity: no countdown here, the backend still rejects an expired ticket.
    const expiresAt = result.ticketValiditySeconds > 0 ? current + result.ticketValiditySeconds * 1000 : 0;
    setNow(current);
    setTicketExpiresAt(expiresAt);
    setAccounts(result.accounts);

    if (result.accounts.length === 1) {
      // Nothing to choose: log in straight away.
      setSelectedKey(result.accounts[0].key);
      await performLogin(result.accounts[0], expiresAt);
      return;
    }

    setSelectedKey("");
    setStep(STEP_ACCOUNT);
    setPending(null);
  };

  /* --------------------------- Step 3: account ---------------------------- */

  /**
   * Exchanges the ticket for a session for `account`.
   * `expiresAt` is passed in because, straight after _verify, the state update
   * for ticketExpiresAt has not been applied yet.
   */
  const performLogin = async (account, expiresAt = ticketExpiresAt) => {
    const ticket = loginTicketRef.current;
    if (!ticket || (expiresAt > 0 && Date.now() >= expiresAt)) {
      restartFromOtp({
        key: "ERR_OTP_LOGIN_TICKET_EXPIRED",
        fallback: "Time to choose an account ran out. Please request a new OTP.",
      });
      return;
    }

    const requestId = startRequest("login");
    try {
      const authResponse = await OtpLoginService.loginWithTicket(account, ticket);
      if (!isCurrentRequest(requestId)) return;

      loginTicketRef.current = ""; // used; never keep it after a successful login
      // login.js stores the session and redirects; this component then unmounts.
      await onAuthenticated(authResponse, account);
      if (isMountedRef.current) setPending(null);
    } catch (err) {
      if (!isCurrentRequest(requestId)) return;
      const message = messageFromError(err);

      if (err?.isNetworkError) {
        // The request never reached the server, so the ticket is unused: show the
        // account list (even for one account) so the user can simply press Login again.
        setStep(STEP_ACCOUNT);
        showError(message);
        setPending(null);
        return;
      }

      // The server rejected the login. The ticket may be single-use, so start
      // again from a fresh OTP rather than retrying with it.
      restartFromOtp(message);
    }
  };

  const handleAccountLogin = () => {
    if (pending) return;
    const account = accounts.find((item) => item.key === selectedKey);
    if (!account) {
      showError({ key: "ERR_SELECT_ACCOUNT", fallback: "Select an account to continue." });
      return;
    }
    performLogin(account);
  };

  // Ticket ran out while the user was choosing (skipped while a login request is in flight).
  useEffect(() => {
    if (step === STEP_ACCOUNT && !pending && ticketExpiresAt && now >= ticketExpiresAt) {
      restartFromOtp({
        key: "ERR_OTP_LOGIN_TICKET_EXPIRED",
        fallback: "Time to choose an account ran out. Please request a new OTP.",
      });
    }
    // restartFromOtp only uses state setters, so it is safe to leave out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, step, pending, ticketExpiresAt]);

  const handleChangeNumber = () => {
    requestIdRef.current += 1; // ignore any request still in flight
    clearTicket();
    setPending(null);
    setStep(STEP_MOBILE);
    setOtp("");
    setSentTo("");
    setToast(null);
    setResendAvailableAt(0);
    // The consent checkboxes are drawn again, unticked unless already remembered.
    setConsentAccepted(consentFields.length === 0);
    // The number is kept so the user can correct one digit instead of retyping.
    setMobileDefaults(buildMobileDefaults(mobileInput, consentFields));
  };

  /* -------------------------------- Render -------------------------------- */

  const formatValidity = (seconds) =>
    seconds >= 60
      ? `${Math.ceil(seconds / 60)} ${tf("CORE_COMMON_MINUTES", "minutes")}`
      : `${seconds} ${tf("CORE_COMMON_SECONDS", "seconds")}`;

  // Each step is one FormComposerV2 card: its fields, its button and (after step 1) "Change mobile number".
  const stepConfig = {
    [STEP_MOBILE]: {
      fields: [
        {
          label: tf("CORE_LOGIN_MOBILE_NUMBER", "Mobile Number"),
          type: "text",
          key: MOBILE_FIELD,
          isMandatory: true,
          populators: {
            name: MOBILE_FIELD,
            validation: { required: true, maxlength: MOBILE_INPUT_MAX_LENGTH },
            error: tf("ERR_INVALID_MOBILE_NUMBER", "Enter a valid 10-digit mobile number."),
          },
        },
        // Same Privacy / Terms checkboxes as the password form: needed before an OTP is sent.
        ...consentFields,
      ],
      onSubmit: handleSendOtp,
      label: pending === "send" ? tf("CORE_LOGIN_SENDING_OTP", "Sending OTP...") : tf("CORE_LOGIN_SEND_OTP", "Send OTP"),
      disabled: !mobileInput.trim() || !consentAccepted,
    },
    [STEP_OTP]: {
      text: (
        <div style={HELPER_TEXT_STYLE}>
          {tf("CORE_LOGIN_OTP_SENT_TO", "OTP sent to")} +91 {maskMobile(sentTo)}
          {otpValiditySeconds > 0 && (
            <Fragment>
              . {tf("CORE_LOGIN_OTP_VALID_FOR", "It is valid for")} {formatValidity(otpValiditySeconds)}.
            </Fragment>
          )}
        </div>
      ),
      fields: [
        {
          label: tf("CORE_LOGIN_ENTER_OTP", "Enter OTP"),
          type: "custom",
          key: "otp",
          // Shows the red "*" like Username / Password. The OTP lives in this component's state, not
          // in the form, so the form's own "required" check is switched off below.
          isMandatory: true,
          populators: {
            name: "otp",
            validation: { required: false },
            // "custom" fields render this element as it is.
            component: (
              <OtpField
                tf={tf}
                otp={otp}
                onChange={handleOtpChange}
                resendSecondsLeft={resendSecondsLeft}
                onResend={handleResendOtp}
                isResending={pending === "resend"}
                disabled={Boolean(pending)}
              />
            ),
          },
        },
      ],
      onSubmit: handleVerifyOtp,
      label:
        pending === "verify" || pending === "login"
          ? tf("CORE_LOGIN_VERIFYING_OTP", "Verifying...")
          : tf("CORE_LOGIN_VERIFY_OTP", "Verify & Login"),
      disabled: !isCompleteOtp(otp, OTP_LENGTH),
    },
    [STEP_ACCOUNT]: {
      text: (
        <div style={HELPER_TEXT_STYLE}>
          {accounts.length > 1
            ? tf("CORE_LOGIN_MULTIPLE_ACCOUNTS", "Choose the account to log in with.")
            : tf("CORE_LOGIN_CONFIRM_ACCOUNT", "Log in with this account.")}
        </div>
      ),
      fields: [
        {
          type: "custom",
          key: "account",
          withoutLabel: true,
          populators: {
            name: "account",
            component: (
              <AccountField
                tf={tf}
                accounts={accounts}
                selectedKey={selectedKey}
                onSelect={setSelectedKey}
                disabled={Boolean(pending)}
                ticketExpiresAt={ticketExpiresAt}
                ticketSecondsLeft={ticketSecondsLeft}
              />
            ),
          },
        },
      ],
      onSubmit: handleAccountLogin,
      label: pending === "login" ? tf("CORE_LOGIN_LOGGING_IN", "Logging in...") : tf("CORE_LOGIN_CONTINUE_AS_ACCOUNT", "Login"),
      disabled: !selectedKey,
    },
  }[step];

  return (
    <Fragment>
      {/* key={step}: every step starts as a fresh form, so values never leak between steps. */}
      <FormComposerV2
        key={step}
        onSubmit={stepConfig.onSubmit}
        isDisabled={Boolean(pending) || stepConfig.disabled}
        noBoxShadow
        inline
        submitInForm
        config={[{ body: stepConfig.fields }]}
        defaultValues={step === STEP_MOBILE ? mobileDefaults : NO_DEFAULT_VALUES}
        label={stepConfig.label}
        secondaryActionLabel={step !== STEP_MOBILE ? tf("CORE_LOGIN_CHANGE_MOBILE_NUMBER", "Change mobile number") : undefined}
        onSecondayActionClick={handleChangeNumber}
        onFormValueChange={step === STEP_MOBILE ? onMobileFormValueChange : undefined}
        heading={tf("CORE_LOGIN_WITH_OTP_HEADER", "Login with OTP")}
        text={stepConfig.text}
        className={className}
        cardSubHeaderClassName="loginCardSubHeaderClassName"
        cardClassName={cardClassName}
        buttonClassName="buttonClassName"
      >
        {header}
      </FormComposerV2>
      {toast && <Toast key={toast.id} type={toast.type} label={toast.text} onClose={closeToast} />}
    </Fragment>
  );
};

OtpLogin.propTypes = {
  /** translate-with-fallback: (key, englishFallback) => string */
  tf: PropTypes.func.isRequired,
  /** (authResponse, account) => void; login.js stores the session and redirects */
  onAuthenticated: PropTypes.func.isRequired,
  /** logo / state header shown at the top of the card, same as the password form */
  header: PropTypes.node,
  /** the password form's Privacy / Terms consent fields (empty once both are remembered) */
  consentFields: PropTypes.array,
  className: PropTypes.string,
  cardClassName: PropTypes.string,
};

OtpLogin.defaultProps = {
  header: null,
  consentFields: [],
  className: "",
  cardClassName: "",
};

export default OtpLogin;
