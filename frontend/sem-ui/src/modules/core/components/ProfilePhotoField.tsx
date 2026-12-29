import { translateOr, useTranslate } from "@/shared";
import { Avatar, AvatarFallback, AvatarImage, Button, UserIcon, toast } from "@/ui";
import { useEffect, useRef, useState } from "react";
import {
  PROFILE_PHOTO_UPLOAD_EMPTY,
  useProfilePhotoUpload,
} from "../hooks/use-profile-photo-upload";
import { cropPhoto, type CropArea } from "../utils/photo-crop";
import { isProfilePhotoTooLarge, PROFILE_PHOTO_ACCEPT } from "../utils/profile-photo";
import { PhotoCropDialog } from "./PhotoCropDialog";

interface ProfilePhotoFieldProps {
  /** Image to show; undefined shows the placeholder. */
  readonly imageUrl?: string;
  readonly disabled?: boolean;
  /** Called after a successful upload with the new fileStoreId and the picked file. */
  readonly onUploaded: (fileStoreId: string, file: File) => void;
  readonly onDelete: () => void;
}

/**
 * Profile photo with Delete / Update (Tertiary buttons), as in the Profile
 * Section design. Update opens the picked image for cropping and uploads the
 * cropped photo to egov-filestore on Apply; the profile itself only changes
 * when the page's Save is pressed. Messages follow micro-ui's UploadDrawer; its
 * size limit applies to the cropped photo, so large originals are accepted.
 */
export function ProfilePhotoField({
  imageUrl,
  disabled,
  onUploaded,
  onDelete,
}: ProfilePhotoFieldProps) {
  const { t } = useTranslate();
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useProfilePhotoUpload();
  const [error, setError] = useState<string | null>(null);

  // The picked image while it is being cropped.
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [isCropping, setIsCropping] = useState(false);

  useEffect(() => {
    if (!picked) {
      return;
    }
    return () => URL.revokeObjectURL(picked.url);
  }, [picked]);

  const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so picking the same file again still fires onChange.
    event.target.value = "";
    if (!file) {
      return;
    }

    setError(null);
    setPicked({ file, url: URL.createObjectURL(file) });
  };

  const rejectAsInvalid = () => {
    setPicked(null);
    toast.error(translateOr(t, "CORE_COMMON_PROFILE_INVALID_FILE_INPUT", "Invalid file input"));
  };

  const onCropApply = async (area: CropArea) => {
    if (!picked) {
      return;
    }
    setIsCropping(true);
    try {
      const photo = await cropPhoto(picked.url, area, picked.file.name);
      setPicked(null);
      uploadPhoto(photo);
    } catch {
      rejectAsInvalid();
    } finally {
      setIsCropping(false);
    }
  };

  const uploadPhoto = (file: File) => {
    if (isProfilePhotoTooLarge(file)) {
      const message = translateOr(
        t,
        "CORE_COMMON_PROFILE_MAXIMUM_UPLOAD_SIZE_EXCEEDED",
        "Image must be smaller than 1 MB",
      );
      toast.error(message);
      setError(message);
      return;
    }

    upload.mutate(file, {
      onSuccess: (fileStoreId) => onUploaded(fileStoreId, file),
      onError: (uploadError) => {
        if (uploadError.message === PROFILE_PHOTO_UPLOAD_EMPTY) {
          const message = translateOr(
            t,
            "CORE_COMMON_PROFILE_FILE_UPLOAD_ERROR",
            "Could not upload the photo",
          );
          toast.error(message);
          setError(message);
          return;
        }
        toast.error(translateOr(t, "CORE_COMMON_PROFILE_INVALID_FILE_INPUT", "Invalid file input"));
      },
    });
  };

  const isUploading = upload.isPending;
  const isBusy = disabled || isUploading;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-6">
        <Avatar className="size-[103px] border-[1.5px] border-neutral-300">
          {imageUrl ? (
            <AvatarImage
              src={imageUrl}
              alt={translateOr(t, "CORE_PROFILE_PHOTO_ALT", "Profile photo")}
              className="object-cover"
            />
          ) : null}
          <AvatarFallback className="bg-muted text-muted-foreground">
            <UserIcon className="size-8" aria-hidden="true" />
          </AvatarFallback>
        </Avatar>

        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="link"
            size="sm"
            className="px-0"
            disabled={isBusy || !imageUrl}
            onClick={() => {
              setError(null);
              onDelete();
            }}
          >
            {translateOr(t, "CORE_PROFILE_PHOTO_DELETE", "Delete")}
          </Button>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="px-0"
            disabled={isBusy}
            onClick={() => inputRef.current?.click()}
          >
            {isUploading
              ? translateOr(t, "CORE_PROFILE_PHOTO_UPLOADING", "Uploading...")
              : translateOr(t, "CORE_PROFILE_PHOTO_UPDATE", "Update")}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept={PROFILE_PHOTO_ACCEPT}
            className="hidden"
            aria-label={translateOr(t, "CORE_PROFILE_PHOTO_UPDATE", "Update")}
            data-testid="profile-photo-input"
            onChange={onFileChange}
          />
        </div>
      </div>

      {picked ? (
        <PhotoCropDialog
          imageUrl={picked.url}
          isApplying={isCropping}
          onApply={(area) => void onCropApply(area)}
          onCancel={() => setPicked(null)}
          onImageError={rejectAsInvalid}
        />
      ) : null}

      {error ? <p className="text-sm leading-[21px] text-destructive">{error}</p> : null}
    </div>
  );
}
