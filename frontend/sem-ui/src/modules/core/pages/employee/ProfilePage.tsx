import {
  canRequestMobileChange,
  employeeHomePath,
  type EmployeeProfile,
  extractApiErrorMessage,
  readActiveLocale,
  MOBILE_CHANGE_STATUS,
  searchCurrentUser,
  tenantId,
  translateOr,
  updateUserProfile,
  useAuthStore,
  useTranslate,
} from "@/shared";
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  TopBar,
  toast,
  UserSectionIcon,
} from "@/ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ChangePasswordSection } from "../../components/ChangePasswordSection";
import { MobileChangeRequestDialog } from "../../components/MobileChangeRequestDialog";
import { MobileChangeRequestStatus } from "../../components/MobileChangeRequestStatus";
import { ProfilePhotoField } from "../../components/ProfilePhotoField";
import { CURRENT_USER_PHOTO_KEY } from "../../hooks/use-current-user-photo";
import { useMobileChangeRequests } from "../../hooks/use-mobile-change-requests";
import { useProfileValidationConfig } from "../../hooks/use-profile-validation-config";
import { profilePhotoUrl } from "../../utils/profile-photo";
import {
  isProfileEmailValid,
  isProfileNameValidOnSave,
  isProfileNameValidWhileTyping,
} from "../../utils/profile-validation";

// Sent as `photo` to keep the stored photo; see the note in onSubmit.
const KEEP_STORED_PHOTO = "http";

interface ProfileFormValues {
  name: string;
  email: string;
}

export function ProfilePage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const setUser = useAuthStore((state) => state.setUser);
  const queryClient = useQueryClient();

  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isMobileChangeOpen, setIsMobileChangeOpen] = useState(false);
  const canRequest = canRequestMobileChange(user);
  const mobileChange = useMobileChangeRequests({ enabled: canRequest });
  const latestMobileChange = mobileChange.latest;
  // Value sent as `photo` on save: the URL string from _search keeps the stored photo,
  // a new fileStoreId replaces it, null deletes it (see EmployeeProfile.photo).
  const [photo, setPhoto] = useState<string | null>(null);
  // Local object URL for a just-uploaded photo, until the saved profile returns its real URL.
  const [photoPreview, setPhotoPreview] = useState<string | undefined>();
  const photoPreviewRef = useRef<string | undefined>(undefined);

  const replacePhotoPreview = (next: string | undefined) => {
    if (photoPreviewRef.current) {
      URL.revokeObjectURL(photoPreviewRef.current);
    }
    photoPreviewRef.current = next;
    setPhotoPreview(next);
  };

  useEffect(
    () => () => {
      if (photoPreviewRef.current) {
        URL.revokeObjectURL(photoPreviewRef.current);
      }
    },
    [],
  );
  // Validation as in micro-ui's UserProfile: each field is checked as it's typed (message under
  // the field, doesn't block Save), and Save runs micro-ui's own checks with the MDMS rules.
  const validationConfig = useProfileValidationConfig();
  const nameInvalidMessage = translateOr(
    t,
    "CORE_COMMON_PROFILE_NAME_INVALID",
    "Enter a valid name (letters and spaces, up to 50 characters)",
  );
  const emailInvalidMessage = translateOr(
    t,
    "CORE_COMMON_PROFILE_EMAIL_INVALID",
    "Enter a valid email address",
  );

  const form = useForm<ProfileFormValues>({
    defaultValues: {
      name: "",
      email: "",
    },
  });

  useEffect(() => {
    const uuid = user?.uuid;
    if (!uuid || !employeeTenantId || !accessToken) {
      setIsLoading(false);
      return;
    }

    let isCurrent = true;

    (async () => {
      try {
        const result = await searchCurrentUser(uuid, employeeTenantId, accessToken, user);
        if (!isCurrent) {
          return;
        }

        setProfile(result);
        setPhoto(result?.photo ?? null);
        form.reset({
          name: result?.name ?? "",
          email: result?.emailId ?? "",
        });
      } catch (error) {
        toast.error(translateOr(t, "CORE_PROFILE_LOAD_FAILED", "Failed to load profile"), {
          description:
            extractApiErrorMessage(error) ??
            translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
        });
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      isCurrent = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uuid, employeeTenantId, accessToken]);

  // As micro-ui: once the CRM approves, show the new number. Only when the profile still holds the
  // number the request was raised against, so an old approval can't overwrite a later change.
  useEffect(() => {
    const approvedNumber = latestMobileChange?.newMobileNumber;
    if (
      latestMobileChange?.status !== MOBILE_CHANGE_STATUS.APPROVED ||
      !approvedNumber ||
      !profile ||
      profile.mobileNumber !== latestMobileChange.currentMobileNumber ||
      profile.mobileNumber === approvedNumber
    ) {
      return;
    }
    setProfile({ ...profile, mobileNumber: approvedNumber });
    // micro-ui also updates the saved login user, which the next Save sends.
    if (user) {
      setUser({ ...user, mobileNumber: approvedNumber });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestMobileChange, profile?.mobileNumber]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profile || !employeeTenantId || !accessToken) {
      return;
    }

    if (!isProfileNameValidOnSave(values.name, validationConfig.name)) {
      toast.error(nameInvalidMessage);
      return;
    }
    // micro-ui checks the number held in the saved login user (its `mobileNumber` state).
    if (!validationConfig.mobileNumber.test(user?.mobileNumber ?? "")) {
      toast.error(
        translateOr(
          t,
          "CORE_COMMON_PROFILE_MOBILE_NUMBER_INVALID",
          "Enter a valid 10-digit mobile number starting with 6-9",
        ),
      );
      return;
    }
    if (!isProfileEmailValid(values.email)) {
      toast.error(emailInvalidMessage);
      return;
    }

    setIsSubmitting(true);

    try {
      // Same request as micro-ui's UserProfile: the user saved at login (not the _search record,
      // whose `dob` format /user/profile/_update can't read) plus the edited fields, under the
      // state tenant. Only `photo` differs: micro-ui sends null unless a new photo was uploaded,
      // which deletes the stored one. An untouched photo is sent as "http" instead: egov-user
      // keeps the stored photo for any value containing "http" (UserRepository), and the real
      // URL list from _search is longer than UserRequest.photo's 36-character limit.
      const isPhotoUntouched = photo !== null && photo === (profile.photo ?? null);
      const updated = await updateUserProfile(
        {
          ...user,
          name: values.name,
          gender: profile.gender as string | undefined,
          emailId: values.email,
          photo: isPhotoUntouched ? KEEP_STORED_PHOTO : photo,
          locale: readActiveLocale(),
        },
        tenantId(),
        accessToken,
        user,
      );

      if (user) {
        setUser({ ...user, name: values.name, emailId: values.email });
      }

      const savedPhoto = updated ? (updated.photo ?? null) : photo;
      setProfile({ ...profile, name: values.name, photo: savedPhoto });
      setPhoto(savedPhoto);
      if (profilePhotoUrl(savedPhoto)) {
        replacePhotoPreview(undefined);
      }

      // The sidebar shows the photo too.
      void queryClient.invalidateQueries({ queryKey: [CURRENT_USER_PHOTO_KEY] });

      form.reset(values);
      toast.success(translateOr(t, "CORE_PROFILE_UPDATE_SUCCESS", "Profile updated successfully"));
    } catch {
      toast.error(translateOr(t, "CORE_PROFILE_UPDATE_FAILED", "Failed to update profile"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasPhotoChange = photo !== (profile?.photo ?? null);
  const hasProfileChanges = Boolean(
    form.formState.dirtyFields.name || form.formState.dirtyFields.email || hasPhotoChange,
  );

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center text-sm text-muted-foreground">
        {translateOr(t, "CORE_COMMON_LOADING", "Loading...")}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={translateOr(t, "CORE_PROFILE_TITLE", "Profile Settings")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CORE_PROFILE_TITLE", "Profile Settings") },
        ]}
      />

      <section className="sem-card space-y-4 px-4 py-6">
        <h2 className="flex items-center gap-2 border-b border-neutral-200 pb-3 text-base font-semibold text-ink-950">
          <UserSectionIcon className="size-10 shrink-0" />
          {translateOr(t, "CORE_PROFILE_PERSONAL_DETAILS", "Personal Details")}
        </h2>
        <Form {...form}>
          <form
            onSubmit={(event) => {
              // Not handleSubmit: as in micro-ui, a message under a field doesn't block Save.
              event.preventDefault();
              void onSubmit(form.getValues());
            }}
            className="flex flex-col gap-6"
          >
            <ProfilePhotoField
              imageUrl={photoPreview ?? profilePhotoUrl(photo)}
              disabled={isSubmitting}
              onUploaded={(fileStoreId, file) => {
                replacePhotoPreview(URL.createObjectURL(file));
                setPhoto(fileStoreId);
              }}
              onDelete={() => {
                replacePhotoPreview(undefined);
                setPhoto(null);
              }}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="gap-0.5 text-sm leading-[21px] font-medium text-ink-950">
                      {translateOr(t, "CORE_PROFILE_NAME_LABEL", "Name")}{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-9 rounded border-ink-300 px-3 py-2 text-sm leading-[21px] text-ink-950"
                        placeholder={translateOr(t, "CORE_PROFILE_NAME_PLACEHOLDER", "Enter name")}
                        {...field}
                        onChange={(event) => {
                          const value = event.target.value;
                          field.onChange(value);
                          if (isProfileNameValidWhileTyping(value)) {
                            form.clearErrors("name");
                          } else {
                            form.setError("name", { type: "pattern", message: nameInvalidMessage });
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex flex-col gap-2">
                {/* The field is always disabled: style guide greys its label and text to Neutral_400. */}
                <label className="text-sm leading-[21px] font-medium text-neutral-400">
                  {translateOr(t, "CORE_PROFILE_MOBILE_LABEL", "Mobile No.")}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center text-sm text-neutral-400">
                    +91
                  </span>
                  <Input
                    value={profile?.mobileNumber ?? ""}
                    disabled
                    className="h-9 rounded border-ink-300 px-3 py-2 pl-10 text-sm leading-[21px]"
                  />
                </div>
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm leading-[21px] font-medium text-ink-950">
                      {translateOr(t, "CORE_PROFILE_EMAIL_LABEL", "Email")}
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        className="h-9 rounded border-ink-300 px-3 py-2 text-sm leading-[21px] text-ink-950"
                        placeholder={translateOr(t, "CORE_PROFILE_EMAIL_PLACEHOLDER", "Enter email")}
                        {...field}
                        onChange={(event) => {
                          const value = event.target.value;
                          // As micro-ui: typing exactly the login username is ignored.
                          if (value === user?.userName) {
                            form.clearErrors("email");
                            return;
                          }
                          field.onChange(value);
                          if (isProfileEmailValid(value)) {
                            form.clearErrors("email");
                          } else {
                            form.setError("email", {
                              type: "pattern",
                              message: emailInvalidMessage,
                            });
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {canRequest && !mobileChange.isLoading && !mobileChange.isError ? (
                <div className="flex items-end justify-end">
                  {/* A second request can't be raised while one is pending. */}
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    disabled={latestMobileChange?.isPending}
                    onClick={() => setIsMobileChangeOpen(true)}
                  >
                    {latestMobileChange?.status === MOBILE_CHANGE_STATUS.REJECTED
                      ? translateOr(t, "MOBILE_CHANGE_RAISE_NEW", "Raise New Request")
                      : translateOr(
                          t,
                          "MOBILE_CHANGE_REQUEST_LINK",
                          "Request to change mobile number",
                        )}
                  </Button>
                </div>
              ) : null}

              {canRequest ? (
                <div className="empty:hidden sm:col-start-1">
                  <MobileChangeRequestStatus
                    latest={latestMobileChange}
                    isError={mobileChange.isError}
                    onRetry={mobileChange.refetch}
                  />
                </div>
              ) : null}
            </div>
            <div className="flex justify-end gap-4">
              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting || !hasProfileChanges}
                loading={isSubmitting}
                className="w-fit"
              >
                {isSubmitting
                  ? translateOr(t, "CORE_PROFILE_SAVE_LOADING", "Saving...")
                  : translateOr(t, "CORE_PROFILE_SAVE", "Save")}
              </Button>
            </div>
          </form>
        </Form>
      </section>

      <ChangePasswordSection />

      <MobileChangeRequestDialog
        open={isMobileChangeOpen}
        onOpenChange={setIsMobileChangeOpen}
        currentMobileNumber={profile?.mobileNumber}
      />
    </div>
  );
}
