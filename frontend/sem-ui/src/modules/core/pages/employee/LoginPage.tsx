import { zodResolver } from "@hookform/resolvers/zod";
import {
  employeeForgotPasswordPath,
  employeeHomePath,
  filterRolesForEmployeeTenant,
  hydrateEmployeeJurisdictions,
  loginUser,
  resolveQrLogin,
  setRememberSession,
  tenantId,
  translateOr,
  type LoginResponse,
  useAuthStore,
  useJurisdictionStore,
  useTranslate,
} from "@/shared";
import {
  Button,
  Checkbox,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Label,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  toast,
  Loader2Icon,
} from "@/ui";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthLayout } from "../../components/AuthLayout";
import { LoginTollFreeHelp } from "../../components/LoginTollFreeHelp";
import { MobileOtpLogin } from "../../components/MobileOtpLogin";
import { PasswordFormField } from "../../components/PasswordFormField";
import type { LoginRouteSearch } from "../../routes";
import { isOtpLoginEnabled } from "../../utils/otp-login";
import { clearPasswordChangeCheck } from "../../utils/password-change-required";

function createLoginSchema(t: (key: string) => string) {
  return z.object({
    username: z.string().min(1, translateOr(t, "CORE_LOGIN_USERNAME_REQUIRED", "Username is required")),
    password: z.string().min(1, translateOr(t, "CORE_LOGIN_PASSWORD_REQUIRED", "Password is required")),
  });
}

// Design: 29px tab, 4px/16px padding, Medium grey label, SemiBold primary label when selected.
const loginTabTriggerClass =
  "h-[29px] px-4 py-1 text-neutral-400 after:bg-primary data-[state=active]:font-semibold data-[state=active]:text-primary";

type LoginFormValues = z.infer<ReturnType<typeof createLoginSchema>>;

function extractOAuthErrorDescription(error: unknown): string | undefined {
  const response = (
    error as { response?: { data?: { error_description?: string } } }
  )?.response;
  return response?.data?.error_description;
}

function resolveRedirectPath(from?: string): string {
  return from || employeeHomePath();
}

export function LoginPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as LoginRouteSearch;
  const from = search.from;
  const prefillUsername = search.username ?? "";
  const qrTenantId = search.tenantId;
  const qrFacilityId = search.facilityId;
  const setSession = useAuthStore((state) => state.setSession);
  const setJurisdictionData = useJurisdictionStore((state) => state.setJurisdictionData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Ticked by default, which keeps the session after the browser closes (the behaviour before this option).
  const [rememberMe, setRememberMe] = useState(true);
  const [isResolvingQr, setIsResolvingQr] = useState(Boolean(qrTenantId && qrFacilityId));
  const loginSchema = useMemo(() => createLoginSchema(t), [t]);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: prefillUsername,
      password: "",
    },
  });

  useEffect(() => {
    if (!qrTenantId || !qrFacilityId) {
      return;
    }

    let cancelled = false;

    resolveQrLogin({ tenantId: qrTenantId, facilityId: qrFacilityId })
      .then((result) => {
        if (!cancelled) {
          form.setValue("username", result.userName);
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error(translateOr(t, "CORE_QR_LOGIN_FAILED", "Sign in failed"), {
            description: translateOr(
              t,
              "CORE_QR_LOGIN_FAILED_DESC",
              "We couldn't recognize this QR code. Please log in manually.",
            ),
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsResolvingQr(false);
        }
      });

    return () => {
      cancelled = true;
    };
    // Only ever needs to run once per mount for the tenantId/facilityId this
    // page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Post-login steps shared by password and mobile OTP login.
  const completeLogin = async (response: LoginResponse) => {
    const userInfo = response.UserRequest;
    if (!userInfo?.tenantId) {
      throw new Error("Could not resolve employee tenant");
    }

    const scopedUser = filterRolesForEmployeeTenant(userInfo, userInfo.tenantId);

    const jurisdictionData = await hydrateEmployeeJurisdictions(
      scopedUser,
      response.access_token,
    );

    // Must run before setSession: it decides which storage the session is written to.
    setRememberSession(rememberMe);
    setSession({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      user: scopedUser,
      employeeTenantId: userInfo.tenantId,
    });
    setJurisdictionData(jurisdictionData);
    // MH2-10: every login reads the password flag afresh. egov-user can hand back the same access
    // token on a new login (an earlier one still valid), which would otherwise reuse an old answer.
    clearPasswordChangeCheck();

    toast.success(translateOr(t, "CORE_LOGIN_SUCCESS_TOAST", "Signed in successfully"));
    await navigate({ to: resolveRedirectPath(from) });
  };

  const onSubmit = async (values: LoginFormValues) => {
    setIsSubmitting(true);

    try {
      const response = await loginUser({
        username: values.username.trim(),
        password: values.password.trim(),
        tenantId: tenantId(),
      });

      await completeLogin(response);
    } catch (error) {
      const message =
        extractOAuthErrorDescription(error) ??
        translateOr(t, "CS_LOGIN_INVALID_CREDENTIALS", "Check your credentials and try again.");

      toast.error(translateOr(t, "CS_LOGIN_FAILED", "Sign in failed"), {
        description: message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const otpLoginEnabled = isOtpLoginEnabled();

  const passwordForm = (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex w-full flex-col gap-4">
        {/* Design: 16px between the fields, 12px to Remember me, 16px from there to the button. */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem className="gap-1">
                  <FormLabel className="gap-0.5 text-sm leading-[21px] font-medium text-foreground">
                    {translateOr(t, "CORE_LOGIN_USERNAME_LABEL", "Username")}{" "}
                    <span className="text-destructive">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      autoComplete="username"
                      disabled={isResolvingQr}
                      placeholder={translateOr(
                        t,
                        "CORE_LOGIN_USERNAME_PLACEHOLDER",
                        "Enter your username",
                      )}
                      className="h-9 rounded border-input px-3 py-2 text-sm leading-[21px] text-foreground"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <PasswordFormField
              control={form.control}
              name="password"
              disabled={isResolvingQr}
              label={translateOr(t, "CORE_LOGIN_PASSWORD_LABEL", "Password")}
              placeholder={translateOr(t, "CORE_LOGIN_PASSWORD_PLACEHOLDER", "Enter your password")}
              autoComplete="current-password"
              className="gap-1"
              labelClassName="gap-0.5"
              headerExtra={
                <Link
                  to={employeeForgotPasswordPath()}
                  className="text-body-10 text-primary hover:underline"
                >
                  {translateOr(t, "CORE_LOGIN_FORGOT_PASSWORD", "Forgot Password?")}
                </Link>
              }
            />
          </div>
          <div className="flex min-h-6 items-center gap-2">
            <Checkbox
              id="login-remember-me"
              checked={rememberMe}
              onCheckedChange={(checked) => setRememberMe(checked === true)}
              disabled={isResolvingQr}
              className="border-[1.5px] border-primary"
            />
            <Label
              htmlFor="login-remember-me"
              className="cursor-pointer text-sm leading-[21px] font-normal text-foreground"
            >
              {translateOr(t, "CORE_LOGIN_REMEMBER_ME", "Remember me")}
            </Label>
          </div>
        </div>

        <Button
          type="submit"
          size="lg"
          disabled={isSubmitting || isResolvingQr}
          loading={isSubmitting}
          className="w-full text-base leading-6"
        >
          {isSubmitting
            ? translateOr(t, "CORE_LOGIN_BUTTON_LOADING", "Logging in...")
            : translateOr(t, "CORE_LOGIN_BUTTON", "Log in")}
        </Button>
      </form>
    </Form>
  );

  return (
    <AuthLayout
      title={translateOr(t, "CORE_LOGIN_WELCOME_TITLE", "Welcome")}
      subtitle={translateOr(t, "CORE_LOGIN_SUBTITLE", "Please enter your details to login.")}
      footer={<LoginTollFreeHelp />}
    >

      {isResolvingQr ? (
        <div className="flex items-center gap-2 rounded border border-input bg-card px-3 py-2 text-body-9 text-muted-foreground">
          <Loader2Icon className="size-4 shrink-0 animate-spin" />
          {translateOr(t, "CORE_QR_LOGIN_RESOLVING", "Reading QR code details...")}
        </div>
      ) : null}

      {otpLoginEnabled ? (
        <Tabs defaultValue="username" className="w-full gap-3">
          <TabsList variant="line" className="w-full gap-0">
            <TabsTrigger
              value="username"
              className={loginTabTriggerClass}
            >
              {translateOr(t, "CORE_LOGIN_TAB_USERNAME", "Username")}
            </TabsTrigger>
            <TabsTrigger
              value="mobile"
              className={loginTabTriggerClass}
            >
              {translateOr(t, "CORE_LOGIN_TAB_MOBILE", "Mobile number")}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="username">{passwordForm}</TabsContent>
          <TabsContent value="mobile">
            <MobileOtpLogin onAuthenticated={completeLogin} />
          </TabsContent>
        </Tabs>
      ) : (
        passwordForm
      )}
    </AuthLayout>
  );
}
