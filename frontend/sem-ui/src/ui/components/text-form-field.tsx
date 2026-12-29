import type { ComponentProps } from "react";
import type { Control, FieldPath, FieldValues } from "react-hook-form";
import { FIELD_LABEL } from "../lib/form-styles";
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "./ui/form";
import { Input } from "./ui/input";

interface TextFormFieldProps<TValues extends FieldValues> extends Omit<ComponentProps<typeof Input>, "name" | "required"> {
  control: Control<TValues>;
  name: FieldPath<TValues>;
  label: string;
  /** Marks the label with a red asterisk. On unless turned off. */
  required?: boolean;
}

/** A text field of a form, required unless `required` is false. */
export function TextFormField<TValues extends FieldValues>({
  control,
  name,
  label,
  required = true,
  ...inputProps
}: TextFormFieldProps<TValues>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem className="content-start">
          <FormLabel className={FIELD_LABEL}>
            {label} {required ? <span className="text-destructive">*</span> : null}
          </FormLabel>
          <FormControl>
            <Input {...inputProps} {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
