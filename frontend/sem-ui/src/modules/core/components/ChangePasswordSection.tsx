import { zodResolver } from "@hookform/resolvers/zod";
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
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  passwordConfirmationShape,
  refinePasswordConfirmation,
} from "../utils/password-confirmation-schema";
import { PasswordChangedDialog } from "./PasswordChangedDialog";
import { PasswordFormField } from "./PasswordFormField";

function createChangePasswordSchema(t: (key: string) => string) {
  return refinePasswordConfirmation(
    z.object({
      currentPassword: z
        .string()
        .min(1, translateOr(t, "CORE_PROFILE_CURRENT_PASSWORD_REQUIRED", "Current password is required")),
      ...passwordConfirmationShape(t, {
        newRequiredKey: "CORE_PROFILE_NEW_PASSWORD_REQUIRED",
        confirmRequiredKey: "CORE_PROFILE_CONFIRM_PASSWORD_REQUIRED",
        mismatchKey: "CORE_PROFILE_PASSWORD_MISMATCH",
      }),
    }),
    t,
    "CORE_PROFILE_PASSWORD_MISMATCH",
  );
}

type ChangePasswordFormValues = z.infer<ReturnType<typeof createChangePasswordSchema>>;

const EMPTY_VALUES: ChangePasswordFormValues = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

/**
 * Password-change card rendered inline on the Profile page. It is a separate
 * form from the personal-details form because it hits a different API and a
 * successful change ends the session (the user must sign in again).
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
  const changePasswordSchema = useMemo(() => createChangePasswordSchema(t), [t]);

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: EMPTY_VALUES,
  });

  const [currentPasswordValue, newPasswordValue, confirmPasswordValue] = form.watch([
    "currentPassword",
    "newPassword",
    "confirmPassword",
  ]);
  const canSave = Boolean(currentPasswordValue && newPasswordValue && confirmPasswordValue);
  const hasInput = Boolean(currentPasswordValue || newPasswordValue || confirmPasswordValue);

  const onSubmit = async (values: ChangePasswordFormValues) => {
    const userName = user?.userName;
    if (!employeeTenantId || !accessToken || !userName) {
      return;
    }

    setIsSubmitting(true);

    try {
      await changePasswordInSession(
        {
          existingPassword: values.currentPassword,
          newPassword: values.newPassword,
          confirmPassword: values.confirmPassword,
          username: userName,
          tenantId: employeeTenantId,
        },
        accessToken,
        user,
      );

      setIsSuccess(true);
    } catch {
      toast.error(translateOr(t, "CORE_CHANGE_PASSWORD_FAILED", "Failed to update password"));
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
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PasswordFormField
              control={form.control}
              name="currentPassword"
              label={translateOr(t, "CORE_PROFILE_CURRENT_PASSWORD_LABEL", "Current Password")}
              autoComplete="current-password"
            />

            <PasswordFormField
              control={form.control}
              name="newPassword"
              label={translateOr(t, "CORE_PROFILE_NEW_PASSWORD_LABEL", "New Password")}
              autoComplete="new-password"
            />

            <PasswordFormField
              control={form.control}
              name="confirmPassword"
              label={translateOr(t, "CORE_PROFILE_CONFIRM_PASSWORD_LABEL", "Confirm New Password")}
              autoComplete="new-password"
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
            <Button type="submit" size="sm" disabled={isSubmitting || !canSave} className="w-fit">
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
