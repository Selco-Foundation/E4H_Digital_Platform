import { zodResolver } from "@hookform/resolvers/zod";
import { translateOr, useTranslate, type LoginResponse } from "@/shared";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  toast,
} from "@/ui";
import { cn } from "@/ui/lib/utils";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useOtpLogin } from "../hooks/use-otp-login";
import {
  MOBILE_INPUT_MAX_LENGTH,
  OTP_LENGTH,
  OtpLoginError,
  formatCountdown,
  formatRoleCode,
  isCompleteOtp,
  isValidMobile,
  maskMobile,
  normalizeMobile,
  sanitizeMobileInput,
  secondsUntil,
  summarizeRoles,
  type OtpLoginAccount,
  type SendOtpResult,
} from "../utils/otp-login";
import { OtpInput } from "./OtpInput";

type Step = "mobile" | "otp" | "account";
type Pending = "send" | "resend" | "verify" | "login" | null;

// Below this many seconds the account-selection countdown turns red.
const TICKET_WARNING_SECONDS = 20;

// Role labels shown per account row before "+N more" (the full list is in the row's tooltip).
const MAX_ROLES_SHOWN = 2;

const TICKET_EXPIRED_ERROR = new OtpLoginError(
  "ERR_OTP_LOGIN_TICKET_EXPIRED",
  "Time to choose an account ran out. Please request a new OTP.",
);

const LOGIN_FAILED_ERROR = new OtpLoginError(
  "ERR_OTP_LOGIN_FAILED",
  "Login could not be completed. Please request a new OTP.",
);

function asOtpLoginError(error: unknown): OtpLoginError {
  return error instanceof OtpLoginError
    ? error
    : new OtpLoginError("ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
}

/** Same key pattern the rest of the app uses for tenant names (e.g. TENANT_TENANTS_RJ). */
function tenantI18nKey(tenantId: string): string {
  return `TENANT_TENANTS_${tenantId.replace(/\./g, "_").toUpperCase()}`;
}

function createMobileSchema(t: (key: string) => string) {
  return z.object({
    mobileNumber: z
      .string()
      .min(1, translateOr(t, "CORE_LOGIN_MOBILE_REQUIRED", "Mobile number is required"))
      .refine(
        isValidMobile,
        translateOr(t, "ERR_INVALID_MOBILE_NUMBER", "Enter a valid 10-digit mobile number."),
      ),
  });
}

type MobileFormValues = z.infer<ReturnType<typeof createMobileSchema>>;

interface MobileOtpLoginProps {
  /**
   * Runs the post-login steps (session, jurisdictions, redirect) shared with
   * password login. Rejecting sends the user back to request a new OTP.
   */
  readonly onAuthenticated: (response: LoginResponse) => Promise<void>;
}

/**
 * Employee login with mobile number + OTP, in up to three steps:
 *   1. mobile  -> send OTP
 *   2. otp     -> verify (returns a login ticket + the linked accounts)
 *   3. account -> only when the number has more than one account;
 *                 with one account the login happens straight after step 2.
 * Ported from micro-ui core/src/pages/employee/Login/OtpLogin.js.
 */
export function MobileOtpLogin({ onAuthenticated }: MobileOtpLoginProps) {
  const { t } = useTranslate();
  const { sendOtp, verifyOtp, loginWithTicket } = useOtpLogin();

  const [step, setStep] = useState<Step>("mobile");
  const [sentTo, setSentTo] = useState(""); // normalized number the current OTP was sent to
  const [otp, setOtp] = useState("");
  const [otpValiditySeconds, setOtpValiditySeconds] = useState(0);
  const [accounts, setAccounts] = useState<OtpLoginAccount[]>([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [pending, setPending] = useState<Pending>(null);

  // Timers are end timestamps, not counters, because browsers slow down
  // intervals in background tabs. `now` ticks only while a timer runs.
  const [now, setNow] = useState(() => Date.now());
  const [resendAvailableAt, setResendAvailableAt] = useState(0);
  const [ticketExpiresAt, setTicketExpiresAt] = useState(0);

  // The login ticket works like a short-lived password: memory only, never
  // rendered, stored or logged, and wiped once used or expired.
  const loginTicketRef = useRef("");

  // Each request gets an id; "Change mobile number" or a newer request bumps
  // it, so a slow response from an older request is ignored.
  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      loginTicketRef.current = "";
    };
  }, []);

  const mobileSchema = useMemo(() => createMobileSchema(t), [t]);
  const form = useForm<MobileFormValues>({
    resolver: zodResolver(mobileSchema),
    defaultValues: { mobileNumber: "" },
  });

  const resendSecondsLeft = secondsUntil(resendAvailableAt, now);
  const ticketSecondsLeft = secondsUntil(ticketExpiresAt, now);
  const timerRunning = resendSecondsLeft > 0 || (step === "account" && ticketExpiresAt > 0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  /* ------------------------------ Helpers ------------------------------- */

  const showError = (error: OtpLoginError) => {
    toast.error(translateOr(t, "CS_LOGIN_FAILED", "Sign in failed"), {
      description: translateOr(t, error.i18nKey, error.fallback),
    });
  };

  const startRequest = (kind: Exclude<Pending, null>) => {
    requestIdRef.current += 1;
    setPending(kind);
    return requestIdRef.current;
  };

  const isCurrentRequest = (id: number) => isMountedRef.current && id === requestIdRef.current;

  const clearTicket = () => {
    loginTicketRef.current = "";
    setTicketExpiresAt(0);
    setAccounts([]);
    setSelectedKey("");
  };

  /** Back to the OTP step with "Resend OTP" available at once: the OTP was already used. */
  const restartFromOtp = (error: OtpLoginError) => {
    clearTicket();
    setOtp("");
    setStep("otp");
    setResendAvailableAt(0);
    setNow(Date.now());
    showError(error);
    setPending(null);
  };

  const applySendResult = ({ resendAfterSeconds, otpValiditySeconds: validity }: SendOtpResult) => {
    const current = Date.now();
    setNow(current);
    setResendAvailableAt(current + resendAfterSeconds * 1000);
    setOtpValiditySeconds(validity);
  };

  /* ---------------------------- Step 1: mobile ---------------------------- */

  const handleSendOtp = async ({ mobileNumber }: MobileFormValues) => {
    if (pending) return;

    const mobile = normalizeMobile(mobileNumber);
    const requestId = startRequest("send");
    try {
      const result = await sendOtp(mobile);
      if (!isCurrentRequest(requestId)) return;
      setSentTo(mobile);
      setOtp("");
      applySendResult(result);
      setStep("otp");
    } catch (error) {
      if (!isCurrentRequest(requestId)) return;
      showError(asOtpLoginError(error));
    }
    setPending(null);
  };

  /* ----------------------------- Step 2: OTP ------------------------------ */

  const handleResendOtp = async () => {
    if (pending || resendSecondsLeft > 0 || !sentTo) return;

    const requestId = startRequest("resend");
    try {
      const result = await sendOtp(sentTo);
      if (!isCurrentRequest(requestId)) return;
      setOtp(""); // the old OTP is no longer valid
      applySendResult(result);
      toast.success(translateOr(t, "CORE_LOGIN_OTP_RESENT", "A new OTP has been sent."));
    } catch (error) {
      if (!isCurrentRequest(requestId)) return;
      showError(asOtpLoginError(error));
    }
    setPending(null);
  };

  const handleVerifyOtp = async (event: FormEvent) => {
    event.preventDefault();
    if (pending || !isCompleteOtp(otp)) return;

    const requestId = startRequest("verify");
    let result;
    try {
      result = await verifyOtp({ mobileNumber: sentTo, otp });
    } catch (error) {
      if (!isCurrentRequest(requestId)) return;
      showError(asOtpLoginError(error));
      setOtp(""); // let the user type a fresh OTP straight away
      setPending(null);
      return;
    }
    if (!isCurrentRequest(requestId)) return;

    loginTicketRef.current = result.loginTicket;
    const current = Date.now();
    // 0 = the backend sent no validity: no countdown, the backend still rejects an expired ticket.
    const expiresAt =
      result.ticketValiditySeconds > 0 ? current + result.ticketValiditySeconds * 1000 : 0;
    setNow(current);
    setTicketExpiresAt(expiresAt);
    setAccounts(result.accounts);

    if (result.accounts.length === 1) {
      setSelectedKey(result.accounts[0].key);
      await performLogin(result.accounts[0], expiresAt);
      return;
    }

    setSelectedKey("");
    setStep("account");
    setPending(null);
  };

  /* --------------------------- Step 3: account ---------------------------- */

  /**
   * Exchanges the ticket for a session. `expiresAt` is passed in because straight
   * after _verify the ticketExpiresAt state update has not been applied yet.
   */
  const performLogin = async (account: OtpLoginAccount, expiresAt = ticketExpiresAt) => {
    const loginTicket = loginTicketRef.current;
    if (!loginTicket || (expiresAt > 0 && Date.now() >= expiresAt)) {
      restartFromOtp(TICKET_EXPIRED_ERROR);
      return;
    }

    const requestId = startRequest("login");
    let response: LoginResponse;
    try {
      response = await loginWithTicket({ account, loginTicket });
    } catch (error) {
      if (!isCurrentRequest(requestId)) return;
      const loginError = asOtpLoginError(error);

      if (loginError.isNetworkError) {
        // Never reached the server, so the ticket is unused: show the account
        // list (even for one account) so the user can press Login again.
        setStep("account");
        showError(loginError);
        setPending(null);
        return;
      }

      // The server rejected it. The ticket may be single-use, so ask for a new OTP.
      restartFromOtp(loginError);
      return;
    }
    if (!isCurrentRequest(requestId)) return;

    loginTicketRef.current = ""; // used; never keep it after a successful login
    try {
      // LoginPage stores the session and redirects; this component then unmounts.
      await onAuthenticated(response);
    } catch {
      if (isMountedRef.current) restartFromOtp(LOGIN_FAILED_ERROR);
      return;
    }
    if (isMountedRef.current) setPending(null);
  };

  const handleAccountLogin = (event: FormEvent) => {
    event.preventDefault();
    if (pending) return;
    const account = accounts.find((item) => item.key === selectedKey);
    if (account) void performLogin(account);
  };

  // Ticket ran out while the user was choosing (skipped while a login request is in flight).
  useEffect(() => {
    if (step === "account" && !pending && ticketExpiresAt && now >= ticketExpiresAt) {
      restartFromOtp(TICKET_EXPIRED_ERROR);
    }
    // restartFromOtp only uses state setters and refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, step, pending, ticketExpiresAt]);

  const handleChangeNumber = () => {
    requestIdRef.current += 1; // ignore any request still in flight
    clearTicket();
    setPending(null);
    setStep("mobile");
    setOtp("");
    setSentTo("");
    setResendAvailableAt(0);
    // The typed number is kept so the user can fix one digit instead of retyping.
  };

  /* -------------------------------- Render -------------------------------- */

  const formatValidity = (seconds: number) =>
    seconds >= 60
      ? `${Math.ceil(seconds / 60)} ${translateOr(t, "CORE_COMMON_MINUTES", "minutes")}`
      : `${seconds} ${translateOr(t, "CORE_COMMON_SECONDS", "seconds")}`;

  const changeNumberButton = (
    <button
      type="button"
      onClick={handleChangeNumber}
      className="self-center cursor-pointer text-body-10 text-primary hover:underline active:text-primary-800 active:underline"
    >
      {translateOr(t, "CORE_LOGIN_CHANGE_MOBILE_NUMBER", "Change mobile number")}
    </button>
  );

  if (step === "mobile") {
    return (
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSendOtp)}
          className="flex w-full flex-col gap-4"
          noValidate
        >
          <FormField
            control={form.control}
            name="mobileNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="gap-0.5 text-sm leading-[21px] font-medium text-foreground">
                  {translateOr(t, "CORE_LOGIN_MOBILE_NUMBER", "Mobile number")}{" "}
                  <span className="text-destructive">*</span>
                </FormLabel>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-body-9 text-foreground">
                    +91
                  </span>
                  <FormControl>
                    <Input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      maxLength={MOBILE_INPUT_MAX_LENGTH}
                      disabled={Boolean(pending)}
                      placeholder={translateOr(
                        t,
                        "CORE_LOGIN_MOBILE_PLACEHOLDER",
                        "Enter your mobile number",
                      )}
                      className="h-9 rounded border-input py-2 pr-3 pl-11 text-sm leading-[21px] text-foreground"
                      {...field}
                      onChange={(event) => field.onChange(sanitizeMobileInput(event.target.value))}
                    />
                  </FormControl>
                </div>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" size="lg" disabled={Boolean(pending)} loading={pending === "send"} className="w-full">
            {pending === "send"
              ? translateOr(t, "CORE_LOGIN_SENDING_OTP", "Sending OTP...")
              : translateOr(t, "CORE_LOGIN_SEND_OTP", "Send OTP")}
          </Button>
        </form>
      </Form>
    );
  }

  if (step === "otp") {
    return (
      <form onSubmit={handleVerifyOtp} className="flex w-full flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <p className="text-body-9 text-muted-foreground">
            {translateOr(t, "CORE_LOGIN_OTP_SENT_TO", "OTP sent to")} +91 {maskMobile(sentTo)}
            {otpValiditySeconds > 0
              ? `. ${translateOr(t, "CORE_LOGIN_OTP_VALID_FOR", "It is valid for")} ${formatValidity(otpValiditySeconds)}.`
              : null}
          </p>
          <span className="text-body-10 text-foreground">
            {translateOr(t, "CORE_LOGIN_ENTER_OTP", "Enter OTP")}
            <span className="ml-0.5 text-destructive">*</span>
          </span>
          <OtpInput value={otp} onChange={setOtp} length={OTP_LENGTH} />
          <button
            type="button"
            onClick={() => void handleResendOtp()}
            disabled={resendSecondsLeft > 0 || Boolean(pending)}
            className="self-start cursor-pointer text-body-10 text-primary hover:underline active:text-primary-800 active:underline disabled:cursor-not-allowed disabled:text-neutral-300 disabled:no-underline"
          >
            {resendSecondsLeft > 0
              ? `${translateOr(t, "CORE_LOGIN_RESEND_OTP_IN", "Resend OTP in")} ${resendSecondsLeft}s`
              : pending === "resend"
                ? translateOr(t, "CORE_LOGIN_SENDING_OTP", "Sending OTP...")
                : translateOr(t, "CORE_LOGIN_RESEND_OTP", "Resend OTP")}
          </button>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={Boolean(pending) || !isCompleteOtp(otp)}
          loading={pending === "verify" || pending === "login"}
          className="w-full"
        >
          {pending === "verify" || pending === "login"
            ? translateOr(t, "CORE_LOGIN_VERIFYING_OTP", "Verifying...")
            : translateOr(t, "CORE_LOGIN_VERIFY_OTP", "Verify & Login")}
        </Button>
        {changeNumberButton}
      </form>
    );
  }

  const showTenant = new Set(accounts.map((account) => account.tenantId)).size > 1;

  return (
    <form onSubmit={handleAccountLogin} className="flex w-full flex-col gap-4" noValidate>
      <fieldset disabled={Boolean(pending)} className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-body-9 text-muted-foreground">
          {accounts.length > 1
            ? translateOr(t, "CORE_LOGIN_MULTIPLE_ACCOUNTS", "Choose the account to log in with.")
            : translateOr(t, "CORE_LOGIN_CONFIRM_ACCOUNT", "Log in with this account.")}
        </legend>
        {accounts.map((account) => {
          const isSelected = account.key === selectedKey;
          const roleLabels = account.roleCodes.map((code) =>
            translateOr(t, `ACCESSCONTROL_ROLES_ROLES_${code}`, formatRoleCode(code)),
          );
          const tenantLabel = showTenant
            ? translateOr(t, tenantI18nKey(account.tenantId), account.tenantId)
            : "";
          const details = [summarizeRoles(roleLabels, MAX_ROLES_SHOWN), tenantLabel]
            .filter(Boolean)
            .join(" · ");
          const allDetails = [roleLabels.join(", "), tenantLabel].filter(Boolean).join(" · ");

          return (
            <label
              key={account.key}
              title={allDetails}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded border px-3 py-2",
                isSelected ? "border-primary bg-primary/5" : "border-input",
              )}
            >
              <input
                type="radio"
                name="otp-login-account"
                value={account.key}
                checked={isSelected}
                onChange={() => setSelectedKey(account.key)}
                className="sem-radio mt-1"
              />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                {/* Names can repeat across accounts, so the username leads. */}
                <span className="truncate text-body-9 text-foreground">
                  <strong>{account.userName}</strong>
                  {account.name ? <span className="text-muted-foreground"> · {account.name}</span> : null}
                </span>
                {details ? (
                  <span className="truncate text-body-12 text-muted-foreground">{details}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </fieldset>

      {ticketExpiresAt > 0 ? (
        <p
          className={cn(
            "-mt-3 text-right text-xs leading-[18px]",
            ticketSecondsLeft <= TICKET_WARNING_SECONDS ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {translateOr(t, "CORE_LOGIN_CHOOSE_WITHIN", "Expires in")} {formatCountdown(ticketSecondsLeft)}
        </p>
      ) : null}

      <Button
        type="submit"
        size="lg"
        disabled={Boolean(pending) || !selectedKey}
        loading={pending === "login"}
        className="w-full"
      >
        {pending === "login"
          ? translateOr(t, "CORE_LOGIN_LOGGING_IN", "Logging in...")
          : translateOr(t, "CORE_LOGIN_CONTINUE_AS_ACCOUNT", "Login")}
      </Button>
      {changeNumberButton}
    </form>
  );
}
