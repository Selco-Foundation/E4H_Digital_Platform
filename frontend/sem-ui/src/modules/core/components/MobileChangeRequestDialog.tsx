import { zodResolver } from "@hookform/resolvers/zod";
import {
  createMobileChangeSchema,
  employeeHomePath,
  formatMobileNumber,
  mobileChangeErrorMessage,
  sanitizeNewMobileInput,
  translateOr,
  useTranslate,
} from "@/shared";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  ResolvedStatIcon,
  toast,
} from "@/ui";
import { Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useCreateMobileChangeRequest } from "../hooks/use-create-mobile-change-request";

interface MobileChangeRequestDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly currentMobileNumber?: string;
}

/**
 * "Request to change mobile number" dialog on the Profile page. Submitting
 * raises a request for a CRM to approve; the number itself is not changed
 * here, and the current number stays active until approval. After a
 * successful submit the dialog switches to a "Request Submitted" view.
 *
 * Typography uses plain Tailwind classes equal to the style-guide tokens
 * (title = Body/8 16/24/600, label = Body/10 14/21/500) because `cn`'s
 * tailwind-merge doesn't know the custom `text-body-*` sizes yet and would
 * drop them when merged with shadcn's defaults.
 */
export function MobileChangeRequestDialog({
  open,
  onOpenChange,
  currentMobileNumber,
}: MobileChangeRequestDialogProps) {
  const { t } = useTranslate();

  const schema = useMemo(
    () => createMobileChangeSchema(t, currentMobileNumber),
    [t, currentMobileNumber],
  );
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { newMobileNumber: "" },
  });

  const mutation = useCreateMobileChangeRequest();
  // The number just submitted; set, the dialog shows the "Request Submitted" view.
  const [submittedNumber, setSubmittedNumber] = useState<string | null>(null);

  function close() {
    setSubmittedNumber(null);
    typedRef.current = false;
    blurredRef.current = false;
    form.reset();
    mutation.reset();
    onOpenChange(false);
  }

  const onSubmit = (values: z.infer<typeof schema>) => {
    if (!mutation.canSubmit) {
      return;
    }
    const number = values.newMobileNumber.trim();
    mutation.mutate(number, {
      onSuccess: () => setSubmittedNumber(number),
      onError: (error) => {
        toast.error(mobileChangeErrorMessage(error, t));
      },
    });
  };

  const newMobileNumber = form.watch("newMobileNumber");
  const isNumberValid = schema.safeParse({ newMobileNumber }).success;

  // micro-ui's timing: show a validation message only once all 10 digits are in, or
  // once the user has typed and then left the field. An untouched field shows none.
  const typedRef = useRef(false);
  const blurredRef = useRef(false);
  const syncValidationMessage = (value: string) => {
    if ((typedRef.current && blurredRef.current) || value.length >= 10) {
      void form.trigger("newMobileNumber");
    } else {
      form.clearErrors("newMobileNumber");
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !mutation.isPending) {
          close();
        }
      }}
    >
      <DialogContent
        showCloseButton={false}
        className={cn(
          "gap-4 rounded-xl border-0 bg-card p-6 shadow-floating sm:max-w-md",
          // The Request Sent frame: 409px wide, 24px corners, a neutral border and 20px padding.
          submittedNumber && "rounded-[24px] border border-neutral-200 p-5 sm:max-w-[409px]",
        )}
      >
        {submittedNumber ? (
          // The frame's spacing: 16px under the icon, 4px between the title and each line, 28px above the button.
          <div className="flex flex-col items-center gap-7 text-center">
            <div className="flex flex-col items-center gap-1">
              {/* The same check as the Resolved card on IM Overview, drawn at 60px. */}
              <ResolvedStatIcon className="mb-3 size-[60px]" />
              <DialogTitle className="text-h7 text-neutral-950">
                {translateOr(t, "MOBILE_CHANGE_SUBMITTED_TITLE", "Request Submitted")}
              </DialogTitle>
              <p className="text-body-9 text-neutral-600">
                {translateOr(t, "MOBILE_CHANGE_SUBMITTED_NUMBER_LABEL", "Mobile number")} +91{" "}
                {formatMobileNumber(submittedNumber)}
              </p>
              <DialogDescription className="text-body-9 text-neutral-600">
                {translateOr(
                  t,
                  "MOBILE_CHANGE_SUBMITTED_DESC",
                  "Your request to update mobile number has been sent to CRM.",
                )}
              </DialogDescription>
            </div>
            <Button asChild size="lg">
              <Link to={employeeHomePath()} onClick={close}>
                {translateOr(t, "CORE_COMMON_GO_TO_HOME", "Go to home")}
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="text-base leading-6 font-semibold text-foreground">
                {translateOr(t, "MOBILE_CHANGE_DIALOG_TITLE", "Request to change mobile number")}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {translateOr(
                  t,
                  "MOBILE_CHANGE_HINT",
                  "Your current number stays active until a CRM approves this request.",
                )}
              </DialogDescription>
            </DialogHeader>

            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="flex flex-col gap-4"
                noValidate
              >
                <FormField
                  control={form.control}
                  name="newMobileNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="gap-0.5 text-sm leading-[21px] font-medium text-foreground">
                        {translateOr(t, "MOBILE_CHANGE_ENTER_NUMBER_LABEL", "Enter mobile number")}{" "}
                        <span className="text-destructive">*</span>
                      </FormLabel>
                      <div className="relative">
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm leading-[21px] text-foreground">
                          +91
                        </span>
                        <FormControl>
                          <Input
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            autoFocus
                            disabled={mutation.isPending}
                            placeholder={translateOr(
                              t,
                              "MOBILE_CHANGE_PLACEHOLDER",
                              "Enter new 10-digit mobile number",
                            )}
                            className="h-9 border-input bg-card py-2 pr-3 pl-11 text-sm leading-[21px] text-foreground"
                            {...field}
                            onChange={(event) => {
                              const value = sanitizeNewMobileInput(event.target.value);
                              field.onChange(value);
                              typedRef.current = true;
                              syncValidationMessage(value);
                            }}
                            onBlur={() => {
                              field.onBlur();
                              blurredRef.current = true;
                              syncValidationMessage(field.value);
                            }}
                          />
                        </FormControl>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-center gap-4">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={mutation.isPending}
                    onClick={close}
                  >
                    {translateOr(t, "CORE_COMMON_CANCEL", "Cancel")}
                  </Button>
                  <Button type="submit" size="sm" disabled={mutation.isPending || !isNumberValid} loading={mutation.isPending}>
                    {mutation.isPending
                      ? translateOr(t, "MOBILE_CHANGE_SUBMIT_LOADING", "Submitting...")
                      : translateOr(t, "MOBILE_CHANGE_DIALOG_SUBMIT", "Submit")}
                  </Button>
                </div>
              </form>
            </Form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
