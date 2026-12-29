import { tenantId, translateOr, EMAIL_PATTERN } from "@/shared";
import type { TFunction } from "i18next";
import { z } from "zod";
import { DEFAULT_VENDOR_SUB_TYPE } from "../constants/config";
import type { Organisation, OrganisationPayload, OrganisationRecord, OrgType } from "../types/organisation";
import { getPasswordPairError } from "./org-password";

const ACTIVE = "ACTIVE";

export function createOrganisationSchema(t: TFunction) {
  const required = translateOr(t, "CORE_COMMON_REQUIRED", "Required");
  const requiredText = () => z.string().trim().min(1, required);

  return z
    .object({
      name: requiredText(),
      status: requiredText(),
      pocName: requiredText(),
      pocPhone: requiredText().refine((phone) => !phone || /^\d{10}$/.test(phone), {
        message: translateOr(t, "ORG_PHONE_INVALID", "Enter a valid 10-digit phone number"),
      }),
      pocEmail: requiredText().refine((email) => !email || EMAIL_PATTERN.test(email), {
        message: translateOr(t, "CS_PROFILE_EMAIL_ERRORMSG", "Enter a valid email address"),
      }),
      pocUsername: requiredText(),
      pocPassword: z.string(),
      pocConfirmPassword: z.string(),
    })
    .superRefine((values, context) => {
      const error = getPasswordPairError(t, values.pocPassword, values.pocConfirmPassword);
      if (error) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [error.field === "password" ? "pocPassword" : "pocConfirmPassword"],
          message: error.message,
        });
      }
    });
}

export type OrganisationFormValues = z.infer<ReturnType<typeof createOrganisationSchema>>;

/** The form's starting values: the organisation's own on edit, blank on create. Never a password. */
export function toOrganisationFormValues(organisation?: Organisation): OrganisationFormValues {
  return {
    name: organisation?.name ?? "",
    status: organisation ? (organisation.status ?? "") : ACTIVE,
    pocName: organisation?.pocName ?? "",
    pocPhone: organisation?.pocPhone ?? "",
    pocEmail: organisation?.pocEmail ?? "",
    pocUsername: organisation?.pocUsername ?? "",
    pocPassword: "",
    pocConfirmPassword: "",
  };
}

function editedFields(values: OrganisationFormValues) {
  return {
    name: values.name,
    orgPocName: values.pocName,
    orgPocPhone: values.pocPhone,
    orgPocEmail: values.pocEmail,
    orgPocUsername: values.pocUsername,
    ...(values.pocPassword ? { orgPocPassword: values.pocPassword } : {}),
  };
}

export function toNewOrganisation(orgType: OrgType, values: OrganisationFormValues): OrganisationPayload {
  return {
    ...editedFields(values),
    tenantId: tenantId(),
    orgType,
    ...(orgType === "VENDOR" ? { orgSubType: DEFAULT_VENDOR_SUB_TYPE } : {}),
    orgStatus: ACTIVE,
    isActive: true,
    orgAddress: [],
  };
}

/**
 * The stored record with the form's changes on top: the API writes every field it is sent, so leaving
 * one out would blank it. The status is changed only by a platform admin; the API refuses it from others.
 */
export function toUpdatedOrganisation(
  stored: OrganisationRecord,
  values: OrganisationFormValues,
  canChangeStatus: boolean,
): OrganisationPayload {
  return {
    ...stored,
    ...editedFields(values),
    tenantId: tenantId(),
    orgStatus: canChangeStatus ? values.status : stored.orgStatus,
    isActive: true,
    orgAddress: [],
  };
}
