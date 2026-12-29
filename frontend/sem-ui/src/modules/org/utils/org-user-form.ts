import { tenantId, translateOr, EMAIL_PATTERN } from "@/shared";
import type { TFunction } from "i18next";
import { z } from "zod";
import type {
  OrgJurisdictionRecord,
  OrgRole,
  OrgRoleGroup,
  OrgUser,
  OrgUserPayload,
  OrgUserSaveResponse,
} from "../types/organisation";
import { getPasswordPairError } from "./org-password";
import { heldRoleGroups, roleCodesOfGroups, roleGroupKey } from "./role-groups";

export function createOrgUserSchema(t: TFunction) {
  const required = translateOr(t, "CORE_COMMON_REQUIRED", "Required");
  const requiredText = () => z.string().trim().min(1, required);

  return z
    .object({
      name: requiredText(),
      userName: requiredText(),
      mobileNumber: requiredText().refine((phone) => !phone || /^\d{10}$/.test(phone), {
        message: translateOr(t, "ORG_PHONE_INVALID", "Enter a valid 10-digit phone number"),
      }),
      emailId: requiredText().refine((email) => !email || EMAIL_PATTERN.test(email), {
        message: translateOr(t, "CS_PROFILE_EMAIL_ERRORMSG", "Enter a valid email address"),
      }),
      roleGroups: z
        .array(z.string())
        .min(1, translateOr(t, "USER_CREATION_SELECT_ROLE_ERROR", "Select at least one role")),
      password: z.string(),
      confirmPassword: z.string(),
    })
    .superRefine((values, context) => {
      const error = getPasswordPairError(t, values.password, values.confirmPassword);
      if (error) {
        context.addIssue({ code: z.ZodIssueCode.custom, path: [error.field], message: error.message });
      }
    });
}

export type OrgUserFormValues = z.infer<ReturnType<typeof createOrgUserSchema>>;

/** The form's starting values: the user's own on edit, blank on create. Never a password. */
export function toOrgUserFormValues(user: OrgUser | undefined, groups: OrgRoleGroup[]): OrgUserFormValues {
  return {
    name: user?.name ?? "",
    userName: user?.userName ?? "",
    mobileNumber: user?.mobileNumber ?? "",
    emailId: user?.emailId ?? "",
    roleGroups: heldRoleGroups(groups, user?.roleCodes ?? []).map(roleGroupKey),
    password: "",
    confirmPassword: "",
  };
}

export function toOrgUserPayload(
  values: OrgUserFormValues,
  jurisdiction: OrgJurisdictionRecord[],
  groups: OrgRoleGroup[],
  orgRoles: OrgRole[],
): OrgUserPayload {
  return {
    name: values.name,
    userName: values.userName,
    mobileNumber: values.mobileNumber,
    emailId: values.emailId,
    tenantId: tenantId(),
    // Every role the picked groups name, whether or not MDMS describes it.
    roles: roleCodesOfGroups(groups, values.roleGroups).map((code) => {
      const name = orgRoles.find((role) => role.code === code)?.name;
      return { code, ...(name ? { name } : {}), tenantId: tenantId() };
    }),
    jurisdiction,
    ...(values.password ? { password: values.password } : {}),
  };
}

/** What to say after a save, including whether the login-details email went out when the API reports it. */
export function orgUserSavedMessage(
  t: TFunction,
  { isCreate, passwordSent, response }: { isCreate: boolean; passwordSent: boolean; response: OrgUserSaveResponse },
): { message: string; emailFailed: boolean } {
  const emailSent = response.credentialsEmailSent;

  if (isCreate) {
    if (emailSent === false) {
      return {
        emailFailed: true,
        message: translateOr(
          t,
          "ORG_USER_CREATED_EMAIL_FAILED",
          "User created, but the email with their login details could not be sent. Share the login details with the user yourself, or edit the user to set a new password.",
        ),
      };
    }
    return {
      emailFailed: false,
      message: emailSent
        ? translateOr(t, "ORG_USER_CREATED_EMAILED", "User created. Their login details have been emailed to them.")
        : translateOr(t, "ORGANIZATION_USER_CREATION_SUCCESS", "User created successfully"),
    };
  }

  if (!passwordSent) {
    return {
      emailFailed: false,
      message: translateOr(t, "ORGANIZATION_USER_UPDATION_SUCCESS", "User updated successfully"),
    };
  }
  if (emailSent === false) {
    return {
      emailFailed: true,
      message: translateOr(
        t,
        "ORG_USER_PWD_RESET_EMAIL_FAILED",
        "User updated and password reset, but the email with the new login details could not be sent. Share the new password with the user yourself.",
      ),
    };
  }
  return {
    emailFailed: false,
    message: emailSent
      ? translateOr(t, "ORG_USER_PWD_RESET_EMAILED", "User updated. They have been emailed their new login details.")
      : translateOr(t, "ORG_USER_PWD_RESET_SUCCESS", "User updated and password reset."),
  };
}
