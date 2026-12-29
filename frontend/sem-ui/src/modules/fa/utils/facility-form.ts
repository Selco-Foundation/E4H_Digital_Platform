import { EMAIL_PATTERN, tenantId, translateOr } from "@/shared";
import type { TFunction } from "i18next";
import { z } from "zod";
import type {
  DesignTypeMaster,
  FacilityMasters,
  FacilityRecord,
  FacilityUpdate,
  FacilityTypeMaster,
  NewFacility,
} from "../types/facility";

export const HEALTH = "HEALTH";

/** The form's identifier fields, which must be unique across facilities. */
export type IdentifierField = "hfrId" | "ninId" | "pocUsername";

/** The identifiers asked for in a category. None until a category is picked. */
export function identifierFields(category: string): IdentifierField[] {
  if (!category) {
    return [];
  }
  return category === HEALTH ? ["hfrId", "ninId"] : ["pocUsername"];
}

const POC_NAME = /^[^"$<>?\\~`!@#%^()+={}[\]*,:;“”‘’]*$/;
const NO_SPACES = /^\S*$/;
const PHONE = /^\d{10}$/;
const LATITUDE = /^-?(90(\.0+)?|[1-8]?\d(\.\d+)?)$/;
const LONGITUDE = /^-?(180(\.0+)?|1[0-7]\d(\.\d+)?|\d{1,2}(\.\d+)?)$/;

/** `category` decides which identifiers are asked for, and so checked. */
export function createFacilitySchema(t: TFunction, category: string) {
  const shown = identifierFields(category);
  const required = translateOr(t, "CORE_COMMON_REQUIRED", "Required");
  const requiredText = () => z.string().trim().min(1, required);
  const identifier = (field: IdentifierField, messageKey: string) => {
    if (!shown.includes(field)) {
      return z.string();
    }
    // HFR ID and NIN are optional one by one; see isMissingHealthId.
    const text = field === "pocUsername" ? requiredText() : z.string().trim();
    return text.refine((value) => NO_SPACES.test(value), {
      message: translateOr(t, messageKey, "Spaces are not allowed"),
    });
  };

  return z.object({
    state: requiredText(),
    district: requiredText(),
    block: requiredText(),
    name: requiredText(),
    category: requiredText(),
    type: requiredText(),
    designType: requiredText(),
    vendorCode: z.string(),
    pocName: requiredText().refine((name) => POC_NAME.test(name), {
      message: translateOr(t, "FACILITY_POC_NAME_VALIDATION_ERROR", "Special characters are not allowed"),
    }),
    pocUsername: identifier("pocUsername", "FACILITY_POC_USERNAME_VALIDATION_ERROR"),
    pocPhone: requiredText().refine((phone) => !phone || PHONE.test(phone), {
      message: translateOr(t, "FACILITY_POC_PHONE_VALIDATION_ERROR", "Enter a valid 10-digit phone number"),
    }),
    pocEmail: z
      .string()
      .trim()
      .refine((email) => !email || EMAIL_PATTERN.test(email), {
        message: translateOr(t, "CS_PROFILE_EMAIL_ERRORMSG", "Enter a valid email address"),
      }),
    hfrId: identifier("hfrId", "FACILITY_HFR_ID_VALIDATION_ERROR"),
    ninId: identifier("ninId", "FACILITY_NIN_ID_VALIDATION_ERROR"),
    isOperational: z.string(),
    isOnmReady: z.string(),
    latitude: z
      .string()
      .trim()
      .refine((value) => !value || LATITUDE.test(value), { message: "Enter a valid latitude (-90 to 90)" }),
    longitude: z
      .string()
      .trim()
      .refine((value) => !value || LONGITUDE.test(value), { message: "Enter a valid longitude (-180 to 180)" }),
  });
}

export type FacilityFormValues = z.infer<ReturnType<typeof createFacilitySchema>>;

/** A HEALTH facility needs an HFR ID or a NIN: its point of contact signs in with one of them. */
export function isMissingHealthId(values: FacilityFormValues): boolean {
  return values.category === HEALTH && !values.hfrId && !values.ninId;
}

export function typesForCategory(types: FacilityTypeMaster[], category: string): FacilityTypeMaster[] {
  return types.filter((type) => type.facilityCategory === category);
}

/** The design types made for the category, or, when it has none, those not tied to any category. */
export function designTypesForCategory(designTypes: DesignTypeMaster[], category: string): DesignTypeMaster[] {
  const categoriesOf = (designType: DesignTypeMaster) =>
    [designType.facilityCategories || designType.facilityCategory || []].flat();
  const scoped = designTypes.filter((designType) => categoriesOf(designType).includes(category));
  return scoped.length ? scoped : designTypes.filter((designType) => !categoriesOf(designType).length);
}

/** Drops a picked type or design type that the category doesn't offer. */
export function fitToCategory(values: FacilityFormValues, masters: FacilityMasters) {
  const offers = (options: Array<{ code: string }>, code: string) => options.some((option) => option.code === code);
  return {
    type: offers(typesForCategory(masters.types, values.category), values.type) ? values.type : "",
    designType: offers(designTypesForCategory(masters.designTypes, values.category), values.designType)
      ? values.designType
      : "",
  };
}

const toText = (value: unknown) => (value === null || value === undefined ? "" : String(value));
const toYesNo = (value: boolean | undefined) => (value ? "YES" : "NO");

/** The form's starting values: the facility's own on edit, blank on add. */
export function toFacilityFormValues(facility: FacilityRecord | undefined): FacilityFormValues {
  return {
    state: facility?.boundary?.state ?? "",
    district: facility?.boundary?.district ?? "",
    block: facility?.boundary?.block ?? "",
    name: facility?.facility_name ?? "",
    category: facility?.facility_category ?? "",
    type: facility?.facility_type ?? "",
    designType: facility?.facility_details?.solar_solution_design_type ?? "",
    vendorCode: "",
    pocName: facility?.facility_poc_name ?? "",
    pocUsername: facility?.facility_poc_username ?? "",
    pocPhone: facility?.facility_poc_phone ?? "",
    pocEmail: facility?.facility_poc_email ?? "",
    hfrId: facility?.hfr_id ?? "",
    ninId: facility?.nin_id ?? "",
    isOperational: facility ? toYesNo(facility.isActive) : "YES",
    // A facility that isn't operational can't be O&M ready. Left for the user to pick when adding.
    isOnmReady: facility ? toYesNo(facility.isActive && facility.isOnmReady) : "",
    latitude: toText(facility?.address?.latitude),
    longitude: toText(facility?.address?.longitude),
  };
}

function toAddress(values: FacilityFormValues) {
  return {
    tenantId: tenantId(),
    ...(values.latitude ? { latitude: parseFloat(values.latitude) } : {}),
    ...(values.longitude ? { longitude: parseFloat(values.longitude) } : {}),
  };
}

export function toNewFacility(values: FacilityFormValues): NewFacility {
  const shown = identifierFields(values.category);
  const identifier = (field: IdentifierField) => (shown.includes(field) && values[field]) || undefined;

  return {
    tenant_id: tenantId(),
    facility_name: values.name,
    facility_category: values.category,
    facility_type: values.type,
    isActive: values.isOperational === "YES",
    isOnmReady: values.isOnmReady === "YES",
    blockBoundaryCode: values.block,
    ...(values.vendorCode ? { vendor_code: values.vendorCode } : {}),
    address: toAddress(values),
    facility_poc_name: values.pocName,
    facility_poc_username: identifier("pocUsername"),
    facility_poc_phone: values.pocPhone,
    facility_poc_email: values.pocEmail || undefined,
    hfr_id: identifier("hfrId"),
    nin_id: identifier("ninId"),
    facility_details: { solar_solution_design_type: values.designType },
  };
}

/**
 * The stored record with the form's changes on top. Only the identifiers the category's form shows are
 * sent, "" when cleared. `newBlock` moves the facility, its tickets and every jurisdiction on it.
 */
export function toUpdatedFacility(
  stored: FacilityRecord,
  values: FacilityFormValues,
  newBlock: string | null,
): FacilityUpdate {
  const shown = identifierFields(values.category);
  const isOperational = values.isOperational === "YES";

  return {
    ...stored,
    tenant_id: tenantId(),
    facility_name: values.name,
    facility_category: values.category,
    facility_type: values.type,
    isActive: isOperational,
    isOnmReady: isOperational && values.isOnmReady === "YES",
    address: toAddress(values),
    facility_poc_name: values.pocName,
    facility_poc_phone: values.pocPhone,
    // An email that was never set stays unset instead of becoming "".
    facility_poc_email: values.pocEmail || (stored.facility_poc_email ? "" : stored.facility_poc_email),
    ...(shown.includes("hfrId") ? { hfr_id: values.hfrId } : {}),
    ...(shown.includes("ninId") ? { nin_id: values.ninId } : {}),
    ...(shown.includes("pocUsername") ? { facility_poc_username: values.pocUsername } : {}),
    ...(newBlock ? { blockBoundaryCode: newBlock } : {}),
    facility_details: { solar_solution_design_type: values.designType },
  };
}
