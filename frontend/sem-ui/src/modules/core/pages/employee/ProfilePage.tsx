import { zodResolver } from "@hookform/resolvers/zod";
import {
  employeeHomePath,
  extractApiErrorMessage,
  searchCurrentUser,
  translateOr,
  updateUserProfile,
  useAuthStore,
  useTranslate,
  type EmployeeProfile,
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
  UserIcon,
} from "@/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ChangePasswordSection } from "../../components/ChangePasswordSection";
import { MobileChangeRequestDialog } from "../../components/MobileChangeRequestDialog";
import { MobileChangeRequestStatus } from "../../components/MobileChangeRequestStatus";
import { ProfilePhotoField } from "../../components/ProfilePhotoField";
import { useMobileChangeRequests } from "../../hooks/use-mobile-change-requests";
import { canRequestMobileChange, MOBILE_CHANGE_STATUS } from "../../utils/mobile-change-request";
import { profilePhotoUrl } from "../../utils/profile-photo";

function createProfileSchema(t: (key: string) => string) {
  return z
    .object({
      name: z
        .string()
        .trim()
        .min(1, translateOr(t, "CORE_PROFILE_NAME_REQUIRED", "Name is required")),
      email: z.string().optional(),
    })
    .refine((data) => !data.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email), {
      message: translateOr(t, "CORE_PROFILE_EMAIL_INVALID", "Enter a valid email address"),
      path: ["email"],
    });
}

type ProfileFormValues = z.infer<ReturnType<typeof createProfileSchema>>;

export function ProfilePage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  const setUser = useAuthStore((state) => state.setUser);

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
  const profileSchema = useMemo(() => createProfileSchema(t), [t]);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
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
    if (latestMobileChange?.status !== MOBILE_CHANGE_STATUS.APPROVED || !approvedNumber) {
      return;
    }
    setProfile((current) =>
      current &&
      current.mobileNumber === latestMobileChange.currentMobileNumber &&
      current.mobileNumber !== approvedNumber
        ? { ...current, mobileNumber: approvedNumber }
        : current,
    );
  }, [latestMobileChange, profile?.mobileNumber]);

  const onSubmit = async (values: ProfileFormValues) => {
    if (!profile || !employeeTenantId || !accessToken) {
      return;
    }

    setIsSubmitting(true);

    try {
      const updated = await updateUserProfile(
        {
          ...profile,
          name: values.name.trim(),
          emailId: values.email?.trim() || undefined,
          photo,
        },
        employeeTenantId,
        accessToken,
        user,
      );

      if (user) {
        setUser({ ...user, name: values.name.trim() });
      }

      const savedPhoto = updated ? (updated.photo ?? null) : photo;
      setProfile({ ...profile, name: values.name.trim(), photo: savedPhoto });
      setPhoto(savedPhoto);
      if (profilePhotoUrl(savedPhoto)) {
        replacePhotoPreview(undefined);
      }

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
        title={translateOr(t, "CORE_PROFILE_TITLE", "Profile")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "CORE_PROFILE_TITLE", "Profile") },
        ]}
      />

      <section className="sem-card space-y-6 p-6">
        <h2 className="flex items-center gap-3 text-base font-semibold text-ink-950">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-primary">
            <UserIcon className="size-5" aria-hidden="true" />
          </span>
          {translateOr(t, "CORE_PROFILE_PERSONAL_DETAILS", "Personal Details")}
        </h2>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-6">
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
                    <FormLabel className="text-sm leading-[21px] font-medium text-ink-950">
                      {translateOr(t, "CORE_PROFILE_NAME_LABEL", "Name")}{" "}
                      <span className="text-destructive">*</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-9 rounded border-ink-300 px-3 py-2 text-sm leading-[21px] text-ink-950"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex flex-col gap-2">
                <label className="text-sm leading-[21px] font-medium text-ink-950">
                  {translateOr(t, "CORE_PROFILE_MOBILE_LABEL", "Mobile No.")}
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center text-sm text-ink-600">
                    +91
                  </span>
                  <Input
                    value={profile?.mobileNumber ?? ""}
                    disabled
                    className="h-9 rounded border-ink-300 bg-muted px-3 py-2 pl-10 text-sm leading-[21px] text-ink-950"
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
                        {...field}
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
