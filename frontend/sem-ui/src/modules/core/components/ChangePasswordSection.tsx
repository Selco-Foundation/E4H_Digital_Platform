import {
  changePasswordInSession,
  employeeLoginPath,
  translateOr,
  useAuthStore,
  useJurisdictionStore,
  useTranslate,
} from "@/shared";
import { Button, Form, toast, LockIcon } from "@/ui";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useProfileValidationConfig } from "../hooks/use-profile-validation-config";
import { changePasswordErrorMessage } from "../utils/profile-validation";
import { PasswordChangedDialog } from "./PasswordChangedDialog";
import { PasswordFormField } from "./PasswordFormField";

interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const EMPTY_VALUES: ChangePasswordFormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/**
 * Password-change card rendered inline on the Profile page. It is a separate
 * form from the personal-details form because it hits a different API and a
 * successful change ends the session (the user must sign in again).
 * Validation follows micro-ui's UserProfile: each field is checked against the
 * MDMS password rule as it changes, and the submit checks run on trimmed values.
 */
export function ChangePasswordSection() {
  const { t } = useTranslate();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const clearSession = useAuthStore((state) => state.clearSession);
  const clearJurisdiction = useJurisdictionStore((state) => state.clearJurisdiction);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const passwordPattern = useProfileValidationConfig().password;

  const form = useForm<ChangePasswordFormValues>({
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    const subscription = form.watch((values, { name, type }) => {
      if (type !== "change" || !name) {
        return;
      }
      if (passwordPattern.test(values[name] ?? "")) {
        form.clearErrors(name);
      } else {
        form.setError(name, {
          type: "pattern",
          message: translateOr(
            t,
            "CORE_COMMON_PROFILE_PASSWORD_INVALID",
            "Password must be 8-15 characters: letters, digits or @ # $ %",
          ),
        });
      }
    });
    return () => subscription.unsubscribe();
  }, [form, passwordPattern, t]);

  const [currentPasswordValue, newPasswordValue, confirmPasswordValue] = form.watch([
    "currentPassword",
    "newPassword",
    "confirmPassword",
  ]);
  const canSave = Boolean(currentPasswordValue && newPasswordValue && confirmPasswordValue);
  const hasInput = Boolean(currentPasswordValue || newPasswordValue || confirmPasswordValue);

  const onSubmit = async (values: ChangePasswordFormValues) => {
    const existingPassword = values.currentPassword.trim();
    const newPassword = values.newPassword.trim();
    const confirmPassword = values.confirmPassword.trim();

    if (!(existingPassword && newPassword && confirmPassword)) {
      toast.error(
        translateOr(t, "CORE_COMMON_PROFILE_PASSWORD_MANDATORY", "All password fields are required"),
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(translateOr(t, "CORE_COMMON_PROFILE_PASSWORD_MISMATCH", "Passwords do not match"));
      return;
    }
    if (!passwordPattern.test(newPassword) && !passwordPattern.test(confirmPassword)) {
      toast.error(
        translateOr(
          t,
          "CORE_COMMON_PROFILE_PASSWORD_INVALID",
          "Password must be 8-15 characters: letters, digits or @ # $ %",
        ),
      );
      return;
    }

    const userName = user?.userName;
    if (!employeeTenantId || !accessToken || !userName) {
      return;
    }

    setIsSubmitting(true);

    try {
      await changePasswordInSession(
        {
          existingPassword,
          newPassword,
          confirmPassword,
          username: userName,
          tenantId: employeeTenantId,
        },
        accessToken,
        user,
      );

      setIsSuccess(true);
    } catch (error) {
      toast.error(changePasswordErrorMessage(error, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="sem-card w-full space-y-6 p-6">
      <h2 className="flex items-center gap-3 text-base font-semibold text-ink-950">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
          <LockIcon className="size-5" aria-hidden="true" />
        </span>
        {translateOr(t, "CORE_PROFILE_PASSWORD_SECTION_TITLE", "Password")}
      </h2>

      <Form {...form}>
        <form
          onSubmit={(event) => {
            // Not handleSubmit: as in micro-ui, a field's pattern error doesn't block the submit checks below.
            event.preventDefault();
            void onSubmit(form.getValues());
          }}
          className="flex flex-col gap-6"
        >
          {/* Row gap 4px + FormItem's 8px + the 20px error slot = 32px between rows, error or not. */}
          <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
            <PasswordFormField
              control={form.control}
              name="currentPassword"
              label={translateOr(t, "CORE_PROFILE_CURRENT_PASSWORD_LABEL", "Current Password")}
              autoComplete="current-password"
              reserveMessageSpace
            />

            <PasswordFormField
              control={form.control}
              name="newPassword"
              label={translateOr(t, "CORE_PROFILE_NEW_PASSWORD_LABEL", "New Password")}
              autoComplete="new-password"
              reserveMessageSpace
            />

            <PasswordFormField
              control={form.control}
              name="confirmPassword"
              label={translateOr(t, "CORE_PROFILE_CONFIRM_PASSWORD_LABEL", "Confirm New Password")}
              autoComplete="new-password"
              reserveMessageSpace
            />
          </div>

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isSubmitting || !hasInput}
              onClick={() => form.reset(EMPTY_VALUES)}
            >
              {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting || !canSave} loading={isSubmitting} className="w-fit">
              {isSubmitting
                ? translateOr(t, "CORE_CHANGE_PASSWORD_BUTTON_LOADING", "Changing password...")
                : translateOr(t, "CORE_CHANGE_PASSWORD_BUTTON", "Change Password")}
            </Button>

          </div>
        </form>
      </Form>

      {isSuccess ? (
        <PasswordChangedDialog
          onConfirm={() => {
            clearSession();
            clearJurisdiction();
            navigate({ to: employeeLoginPath() });
          }}
        />
      ) : null}
    </section>
  );
}
