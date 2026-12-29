import { translateOr, useTranslate, type BoundaryHierarchy } from "@/shared";
import {
  Button,
  DIALOG_FIELDS,
  DIALOG_FOOTER,
  DIALOG_FOOTER_BUTTON,
  DialogFooter,
  Form,
  TextFormField,
  toast,
} from "@/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import type { CodeName, FacilityMasters, FacilityRecord } from "../../types/facility";
import {
  createFacilitySchema,
  designTypesForCategory,
  fitToCategory,
  identifierFields,
  isMissingHealthId,
  toFacilityFormValues,
  typesForCategory,
  type FacilityFormValues,
  type IdentifierField,
} from "../../utils/facility-form";
import { boundaryName, boundaryNodes, toBoundaryOptions } from "../../utils/facility-list";
import { FormSelect } from "./FormSelect";

interface FacilityFormProps {
  /** The facility being edited; none when adding one. */
  facility?: FacilityRecord;
  masters: FacilityMasters;
  hierarchy: BoundaryHierarchy | undefined;
  /** The vendor organisations to pick from when adding. Editing them has its own dialog. */
  vendors?: CodeName[];
  /** The identifiers the API refused because another facility uses them. A new list marks the fields again. */
  duplicates: IdentifierField[];
  isSaving: boolean;
  onSubmit: (values: FacilityFormValues) => void;
  onCancel: () => void;
}

/** The Add and Edit Facility form. */
export function FacilityForm({
  facility,
  masters,
  hierarchy,
  vendors = [],
  duplicates,
  isSaving,
  onSubmit,
  onCancel,
}: FacilityFormProps) {
  const { t } = useTranslate();
  const isEditing = Boolean(facility);
  const savedValues = toFacilityFormValues(facility);
  const form = useForm<FacilityFormValues>({
    // Built on each check, since the category decides which fields there are.
    resolver: (values, context, options) =>
      zodResolver(createFacilitySchema(t, values.category))(values, context, options),
    defaultValues: { ...savedValues, ...fitToCategory(savedValues, masters) },
  });
  const { control, getValues, setError, setValue } = form;
  const [state, district, block, category, isOperational] = form.watch([
    "state",
    "district",
    "block",
    "category",
    "isOperational",
  ]);
  const identifiers = identifierFields(category);

  useEffect(() => {
    for (const field of duplicates) {
      setError(field, { message: translateOr(t, "FA_IDENTIFIER_ALREADY_USED", "Already used by another facility") });
    }
  }, [duplicates, setError, t]);

  const handleSubmit = (values: FacilityFormValues) => {
    if (isMissingHealthId(values)) {
      toast.error(translateOr(t, "FACILITY_HFR_OR_NIN_REQUIRED", "Enter an HFR ID or a NIN ID"));
      return;
    }
    onSubmit(values);
  };

  // The facility's own places stay listed even if the boundaries couldn't be loaded.
  const placeOptions = (level: "state" | "district" | "block", picked: string) => {
    const options = toBoundaryOptions(
      t,
      boundaryNodes(level, { state: state ? [state] : [], district: district ? [district] : [] }, hierarchy),
    );
    const isListed = !picked || options.some((option) => option.code === picked);
    return isListed ? options : [...options, { code: picked, name: boundaryName(t, picked) }];
  };
  const yesNo = [
    { code: "YES", name: translateOr(t, "TL_COMMON_YES", "Yes") },
    { code: "NO", name: translateOr(t, "TL_COMMON_NO", "No") },
  ];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="flex min-w-0 flex-col gap-5" noValidate>
        <div className={DIALOG_FIELDS}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormSelect
              control={control}
              name="state"
              label={translateOr(t, "CS_STATE", "State")}
              required
              // A facility only moves within its state.
              disabled={isEditing}
              options={placeOptions("state", state)}
              onPick={() => {
                setValue("district", "");
                setValue("block", "");
              }}
            />
            <FormSelect
              control={control}
              name="district"
              label={translateOr(t, "CS_DISTRICT", "District")}
              required
              disabled={!state}
              options={placeOptions("district", district)}
              onPick={() => setValue("block", "")}
            />
            <FormSelect
              control={control}
              name="block"
              label={translateOr(t, "CS_BLOCK", "Block")}
              required
              disabled={!district}
              options={placeOptions("block", block)}
            />
            <TextFormField control={control} name="name" label={translateOr(t, "FACILITY_NAME", "Facility Name")} />
            <FormSelect
              control={control}
              name="category"
              label={translateOr(t, "FACILITY_CATEGORY", "Facility Category")}
              required
              disabled={isEditing}
              options={masters.categories}
              onPick={() => {
                const fitting = fitToCategory(getValues(), masters);
                setValue("type", fitting.type);
                setValue("designType", fitting.designType);
              }}
            />
            <FormSelect
              control={control}
              name="type"
              label={translateOr(t, "FACILITY_TYPE", "Facility Type")}
              required
              options={typesForCategory(masters.types, category)}
            />
            <FormSelect
              control={control}
              name="designType"
              label={translateOr(t, "FACILITY_SOLAR_SOLUTION_DESIGN_TYPE", "Solar Solution Design Type")}
              required
              options={designTypesForCategory(masters.designTypes, category)}
            />
            {isEditing ? null : (
              <FormSelect
                control={control}
                name="vendorCode"
                label={translateOr(t, "FA_VENDOR_ORGANISATION", "Vendor Organisation")}
                keepOrder
                options={[
                  { code: "", name: translateOr(t, "FA_NO_VENDOR_ORGANISATION", "No vendor organisation") },
                  ...vendors,
                ]}
              />
            )}
            <TextFormField control={control} name="pocName" label={translateOr(t, "FACILITY_POC_NAME", "PoC Name")} />
            {identifiers.includes("pocUsername") ? (
              <TextFormField
                control={control}
                name="pocUsername"
                label={translateOr(t, "FACILITY_POC_USERNAME", "PoC Username")}
                autoComplete="off"
              />
            ) : null}
            <TextFormField
              control={control}
              name="pocPhone"
              label={translateOr(t, "FACILITY_POC_PHONE", "PoC Phone")}
              type="tel"
              inputMode="numeric"
              maxLength={10}
            />
            <TextFormField
              control={control}
              name="pocEmail"
              label={translateOr(t, "FACILITY_POC_EMAIL", "PoC Email")}
              type="email"
              required={false}
            />
            {identifiers.includes("hfrId") ? (
              <TextFormField
                control={control}
                name="hfrId"
                label={translateOr(t, "FACILITY_HFR_ID", "HFR ID")}
                required={false}
              />
            ) : null}
            {identifiers.includes("ninId") ? (
              <TextFormField
                control={control}
                name="ninId"
                label={translateOr(t, "FACILITY_NIN_ID", "NIN ID")}
                required={false}
              />
            ) : null}
            <FormSelect
              control={control}
              name="isOperational"
              label={translateOr(t, "FACILITY_IS_OPERATIONAL", "Is Operational")}
              disabled={!isEditing}
              keepOrder
              options={yesNo}
              onPick={(answer) => {
                if (answer === "NO") {
                  setValue("isOnmReady", "NO");
                }
              }}
            />
            <FormSelect
              control={control}
              name="isOnmReady"
              label={translateOr(t, "FACILITY_IS_ONM_READY", "Is O&M Ready")}
              disabled={isOperational === "NO"}
              keepOrder
              options={yesNo}
            />
            <TextFormField
              control={control}
              name="latitude"
              label={translateOr(t, "FACILITY_LATITUDE", "Latitude")}
              required={false}
            />
            <TextFormField
              control={control}
              name="longitude"
              label={translateOr(t, "FACILITY_LONGITUDE", "Longitude")}
              required={false}
            />
          </div>
        </div>
        <DialogFooter className={DIALOG_FOOTER}>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className={DIALOG_FOOTER_BUTTON}
            disabled={isSaving}
            onClick={onCancel}
          >
            {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
          </Button>
          <Button type="submit" size="lg" className={DIALOG_FOOTER_BUTTON} disabled={isSaving} loading={isSaving}>
            {translateOr(t, "CORE_COMMON_SAVE", "Save")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
