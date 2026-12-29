import { FormField, FormItem, SearchableSelect } from "@/ui";
import type { Control } from "react-hook-form";
import type { CodeName } from "../../types/facility";
import type { FacilityFormValues } from "../../utils/facility-form";

interface FormSelectProps {
  control: Control<FacilityFormValues>;
  name: keyof FacilityFormValues;
  label: string;
  options: CodeName[];
  required?: boolean;
  disabled?: boolean;
  /** Lists the options as given instead of by name. */
  keepOrder?: boolean;
  /** Runs after the pick is stored, for the fields that depend on it. */
  onPick?: (code: string) => void;
}

/** A dropdown of the facility form, storing the picked code. */
export function FormSelect({ control, name, onPick, ...selectProps }: FormSelectProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <FormItem className="content-start">
          <SearchableSelect
            {...selectProps}
            value={field.value}
            error={fieldState.error?.message}
            onChange={(option) => {
              field.onChange(option?.code ?? "");
              onPick?.(option?.code ?? "");
            }}
          />
        </FormItem>
      )}
    />
  );
}
