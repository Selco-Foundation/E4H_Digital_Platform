import { zodResolver } from "@hookform/resolvers/zod";
import {
  changePasswordInSession,
  employeeLoginPath,
  extractApiErrorMessage,
  logoutUser,
  tenantId as stateTenantId,
  translateOr,
  useAuthStore,
  useJurisdictionStore,
  useTranslate,
} from "@/shared";
import { Button, CheckCircle2Icon, Form, toast } from "@/ui";
import { cn } from "@/ui/lib/utils";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthLayout } from "../../components/AuthLayout";
import { PasswordChangedDialog } from "../../components/PasswordChangedDialog";
import { PasswordFormField } from "../../components/PasswordFormField";
import { clearPasswordChangeCheck } from "../../utils/password-change-required";
import { getPasswordRuleChecks, isValidPassword } from "../../utils/password-policy";
import { classifyPasswordUpdateError } from "../../utils/password-update-error";

/**
 * MH2-10: forced password change after login.
 *
 * Reached only through the route gate (routes.tsx), which sends every signed-in route here while
 * the backend says this user must change their password (utils/password-change-required.ts).
 * It sits outside the app shell, so there is no sidebar to leave by; the only ways out are a
 * successful change or Log out.
 *
 * Unlike the forgot-password ChangePasswordPage (OTP, `/user/password/nologin/_update`), this uses
 * the logged-in `/user/password/_update` with the current password and needs no OTP.
 * On success the session ends and the user signs in again with the new password, which also reads
 * a fresh flag from the server.
 */

// Passwords are never trimmed here except the current one, which the login page also trims;
// spaces are not allowed in a new password, so the rule rejects them instead of hiding them.
function createForcedChangeSchema(t: (key: string) => string) {
  return z
    .object({
      currentPassword: z
        .string()
        .min(1, translateOr(t, "CORE_FORCE_PWD_CURRENT_REQUIRED", "Current password is required")),
      newPassword: z
        .string()
        .min(1, translateOr(t, "CORE_CHANGE_PASSWORD_NEW_REQUIRED", "New password is required"))
        .refine(
          isValidPassword,
          translateOr(t, "CORE_FORCE_PWD_ERR_INVALID", "The new password does not meet the password rules"),
        ),
      confirmPassword: z
        .string()
        .min(1, translateOr(t, "CORE_CHANGE_PASSWORD_CONFIRM_REQUIRED", "Confirm password is required")),
    })
    .refine((data) => data.newPassword === data.confirmPassword, {
      message: translateOr(t, "CORE_CHANGE_PASSWORD_MISMATCH", "Passwords do not match"),
      path: ["confirmPassword"],
    })
    .refine((data) => data.newPassword !== data.currentPassword.trim(), {
      message: translateOr(
        t,
        "CORE_FORCE_PWD_ERR_SAME",
        "The new password must be different from your current password",
      ),
      path: ["newPassword"],
    });
}

type ForcedChangeFormValues = z.infer<ReturnType<typeof createForcedChangeSchema>>;

const EMPTY_VALUES: ForcedChangeFormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export function ForcedChangePasswordPage() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const clearSession = useAuthStore((state) => state.clearSession);
  const clearJurisdiction = useJurisdictionStore((state) => state.clearJurisdiction);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const schema = useMemo(() => createForcedChangeSchema(t), [t]);

  const form = useForm<ForcedChangeFormValues>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: EMPTY_VALUES,
  });

  const [currentPassword, newPassword, confirmPassword] = form.watch([
    "currentPassword",
    "newPassword",
    "confirmPassword",
  ]);
  const ruleChecks = getPasswordRuleChecks(newPassword);
  const canSubmit = Boolean(currentPassword && confirmPassword) && isValidPassword(newPassword);
  const isBusy = isSubmitting || isSigningOut || isSuccess;

  /**
   * Ends this session: the server logout is best effort (as in AppShell), the local session is
   * always cleared. Reads the token before clearing it.
   */
  const endSession = async () => {
    const token = accessToken;
    const tenant = employeeTenantId ?? stateTenantId();
    clearPasswordChangeCheck();
    try {
      if (token) {
        await logoutUser(token, tenant);
      }
    } catch {
      // best-effort: proceed with local sign-out even if the server call fails
    } finally {
      clearSession();
      clearJurisdiction();
    }
  };

  const onLogout = async () => {
    if (isBusy) {
      return;
    }
    setIsSigningOut(true);
    await endSession();
    toast.success(translateOr(t, "CORE_LOGOUT_SUCCESS_TOAST", "Signed out successfully"));
    void navigate({ to: employeeLoginPath(), replace: true });
  };

  const onSubmit = async (values: ForcedChangeFormValues) => {
    if (isBusy) {
      return; // no double submits
    }

    const userName = user?.userName;
    const tenant = employeeTenantId ?? user?.tenantId;
    if (!accessToken || !userName || !tenant) {
      toast.error(translateOr(t, "CORE_FORCE_PWD_ERR_GENERIC", "Could not change your password. Please try again"));
      return;
    }

    setIsSubmitting(true);
    try {
      await changePasswordInSession(
        {
          existingPassword: values.currentPassword.trim(),
          newPassword: values.newPassword,
          confirmPassword: values.confirmPassword,
          username: userName,
          tenantId: tenant,
        },
        accessToken,
        user,
      );
      // The old session ends right away, so a refresh while the dialog is open cannot bring the
      // user back to this screen with a password that no longer matches.
      setIsSuccess(true);
      void endSession();
    } catch (error) {
      const kind = classifyPasswordUpdateError(error);
      if (kind === "currentWrong") {
        form.setError("currentPassword", {
          message: translateOr(t, "CORE_FORCE_PWD_ERR_CURRENT_WRONG", "Your current password is incorrect"),
        });
      } else if (kind === "policy") {
        form.setError("newPassword", {
          message: translateOr(t, "CORE_FORCE_PWD_ERR_INVALID", "The new password does not meet the password rules"),
        });
      } else {
        toast.error(translateOr(t, "CORE_FORCE_PWD_ERR_GENERIC", "Could not change your password. Please try again"), {
          description: extractApiErrorMessage(error),
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={translateOr(t, "CORE_FORCE_PWD_HEADER", "Set a new password")}
      subtitle={translateOr(
        t,
        "CORE_FORCE_PWD_INFO",
        "You are signing in with a temporary password. Choose a new password to continue.",
      )}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex w-full flex-col gap-4" noValidate>
          <PasswordFormField
            control={form.control}
            name="currentPassword"
            label={translateOr(t, "CORE_FORCE_PWD_CURRENT_PASSWORD", "Current Password")}
            placeholder={translateOr(t, "CORE_FORCE_PWD_CURRENT_PLACEHOLDER", "Enter your current password")}
            autoComplete="current-password"
            disabled={isBusy}
          />

          <PasswordFormField
            control={form.control}
            name="newPassword"
            label={translateOr(t, "CORE_CHANGE_PASSWORD_NEW_LABEL", "New Password")}
            placeholder={translateOr(t, "CORE_CHANGE_PASSWORD_NEW_PLACEHOLDER", "Enter your new password")}
            autoComplete="new-password"
            disabled={isBusy}
          />

          {/* Live checklist of the MH2-01 rule. Each line carries text, not only a colour (WCAG). */}
          <div className="rounded-lg border border-border bg-neutral-50 px-4 py-3">
            <p className="text-body-10 text-ink-950">
              {translateOr(t, "CORE_FORCE_PWD_RULES_TITLE", "Your new password must have:")}
            </p>
            <ul aria-live="polite" className="mt-2 flex flex-col gap-1">
              {ruleChecks.map((rule) => (
                <li
                  key={rule.key}
                  data-passed={rule.passed}
                  className={cn(
                    "flex items-center gap-2 text-body-12",
                    rule.passed ? "text-success-foreground" : "text-ink-600",
                  )}
                >
                  <CheckCircle2Icon
                    aria-hidden="true"
                    className={cn("size-4", rule.passed ? "text-success-foreground" : "text-ink-300")}
                  />
                  <span>{translateOr(t, rule.labelKey, rule.fallback)}</span>
                  <span className="sr-only">
                    {rule.passed
                      ? translateOr(t, "CORE_FORCE_PWD_RULE_MET", "(met)")
                      : translateOr(t, "CORE_FORCE_PWD_RULE_NOT_MET", "(not met)")}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <PasswordFormField
            control={form.control}
            name="confirmPassword"
            label={translateOr(t, "CORE_CHANGE_PASSWORD_CONFIRM_LABEL", "Confirm Password")}
            placeholder={translateOr(t, "CORE_CHANGE_PASSWORD_CONFIRM_PLACEHOLDER", "Re-enter your new password")}
            autoComplete="new-password"
            disabled={isBusy}
          />

          <div className="mt-2 flex flex-col gap-3">
            <Button type="submit" size="lg" disabled={!canSubmit || isBusy} loading={isSubmitting} className="w-full">
              {isSubmitting
                ? translateOr(t, "CORE_CHANGE_PASSWORD_BUTTON_LOADING", "Changing password...")
                : translateOr(t, "CORE_CHANGE_PASSWORD_BUTTON", "Change Password")}
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={isBusy}
              onClick={() => void onLogout()}
              className="w-full"
            >
              {translateOr(t, "CORE_COMMON_LOGOUT", "Log out")}
            </Button>
          </div>
        </form>
      </Form>

      {isSuccess ? (
        <PasswordChangedDialog
          onConfirm={() => {
            void navigate({ to: employeeLoginPath(), replace: true });
          }}
        />
      ) : null}
    </AuthLayout>
  );
}
