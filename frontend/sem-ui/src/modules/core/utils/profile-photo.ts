/** Same as micro-ui's profile UploadDrawer (core/pages/citizen/Home/ImageUpload/UploadDrawer.js). */
export const PROFILE_PHOTO_MAX_BYTES = 1_000_000;
/** micro-ui only restricts the file picker; there's no type check after picking. */
export const PROFILE_PHOTO_ACCEPT = "image/*, .png, .jpeg, .jpg";
/** egov-filestore `module` tag for employee profile photos (micro-ui uses `${userType}-profile`). */
export const PROFILE_PHOTO_FILESTORE_MODULE = "employee-profile";

export function isProfilePhotoTooLarge(file: File): boolean {
  return file.size >= PROFILE_PHOTO_MAX_BYTES;
}

/**
 * The image URL for a `photo` value from `/user/_search`, which resolves the
 * stored fileStoreId to "original,large,medium,small" URLs. Returns the
 * original, or undefined when there is no resolved URL (no photo, or a bare
 * fileStoreId the backend couldn't resolve).
 */
export function profilePhotoUrl(photo: string | null | undefined): string | undefined {
  const first = photo?.split(",")[0]?.trim();
  return first?.startsWith("http") ? first : undefined;
}
