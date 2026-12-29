import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  DIALOG_FIELDS,
  DIALOG_FOOTER,
  DIALOG_FOOTER_BUTTON,
  DialogFooter,
  FIELD_LABEL,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  PasswordField,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TextFormField,
} from "@/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { useOrgStatusCodes } from "../../hooks/use-org-status-codes";
import type { Organisation } from "../../types/organisation";
import { passwordHint } from "../../utils/org-password";
import {
  createOrganisationSchema,
  toOrganisationFormValues,
  type OrganisationFormValues,
} from "../../utils/organisation-form";
import { orgStatusLabel } from "../OrgStatusBadge";

const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2";
const SECTION_TITLE = "text-body-8 text-neutral-950";

interface OrganisationFormProps {
  /** The organisation being edited; none when adding one. */
  organisation?: Organisation;
  canChangeStatus: boolean;
  isSaving: boolean;
  onSubmit: (values: OrganisationFormValues) => void;
  onCancel: () => void;
}

/** The Add and Edit Organisation form. */
export function OrganisationForm({ organisation, canChangeStatus, isSaving, onSubmit, onCancel }: OrganisationFormProps) {
  const { t } = useTranslate();
  const isEditing = Boolean(organisation);
  const schema = useMemo(() => createOrganisationSchema(t), [t]);
  const form = useForm<OrganisationFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toOrganisationFormValues(organisation),
  });
  const { control } = form;

  const { data: statusCodes = [] } = useOrgStatusCodes();
  // The organisation's own status stays listed even if MDMS no longer has it, so it is never shown blank.
  const statusOptions = [...new Set([...statusCodes, ...(organisation?.status ? [organisation.status] : [])])];

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-w-0 flex-col gap-5" noValidate>
        <div className={DIALOG_FIELDS}>
          <div className={GRID}>
            <TextFormField control={control} name="name" label={translateOr(t, "ORG_NAME", "Organisation Name")} />
            {isEditing ? (
              <FormField
                control={control}
                name="status"
                render={({ field }) => (
                  <FormItem className="content-start">
                    <FormLabel className={FIELD_LABEL}>
                      {translateOr(t, "ORGANIZATION_STATUS", "Status")} <span className="text-destructive">*</span>
                    </FormLabel>
                    <Select value={field.value} onValueChange={field.onChange} disabled={!canChangeStatus}>
                      <FormControl>
                        <SelectTrigger className="w-full" onBlur={field.onBlur}>
                          <SelectValue placeholder={translateOr(t, "ES_COMMON_SELECT_PLACEHOLDER", "Select")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {statusOptions.map((status) => (
                          <SelectItem key={status} value={status} className="text-body-9">
                            {orgStatusLabel(t, status)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
          </div>

          <section className="flex flex-col gap-4">
            <h3 className={SECTION_TITLE}>{translateOr(t, "ORG_POC_SECTION", "Point of Contact")}</h3>
            <div className={GRID}>
              <TextFormField control={control} name="pocName" label={translateOr(t, "ORG_POC_NAME", "PoC Name")} />
              <TextFormField
                control={control}
                name="pocPhone"
                label={translateOr(t, "ORG_POC_PHONE", "PoC Contact")}
                type="tel"
                inputMode="numeric"
                maxLength={10}
              />
              <TextFormField
                control={control}
                name="pocEmail"
                label={translateOr(t, "ORG_POC_EMAIL", "PoC Email")}
                type="email"
              />
              <TextFormField
                control={control}
                name="pocUsername"
                label={translateOr(t, "ORG_POC_USERNAME", "PoC Username")}
                autoComplete="off"
              />
              <FormField
                control={control}
                name="pocPassword"
                // The two are checked as a pair, so a change here can fix or break the other's error.
                rules={{ deps: ["pocConfirmPassword"] }}
                render={({ field, fieldState }) => (
                  <PasswordField
                    label={translateOr(t, "ORG_POC_PASSWORD", "PoC Password")}
                    hint={passwordHint(t, isEditing)}
                    value={field.value}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                  />
                )}
              />
              <FormField
                control={control}
                name="pocConfirmPassword"
                rules={{ deps: ["pocPassword"] }}
                render={({ field, fieldState }) => (
                  <PasswordField
                    label={translateOr(t, "ORG_POC_CONFIRM_PASSWORD", "Confirm PoC Password")}
                    value={field.value}
                    error={fieldState.error?.message}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </section>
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
            {isSaving ? translateOr(t, "CORE_COMMON_SAVING", "Saving...") : translateOr(t, "CORE_COMMON_SAVE", "Save")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
