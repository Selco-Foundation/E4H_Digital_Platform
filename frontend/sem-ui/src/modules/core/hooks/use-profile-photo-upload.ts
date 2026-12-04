import { tenantId, uploadFile } from "@/shared";
import { useMutation } from "@tanstack/react-query";
import { PROFILE_PHOTO_FILESTORE_MODULE } from "../utils/profile-photo";

/** Thrown when the upload succeeds but returns no file, like micro-ui's "file upload error" case. */
export const PROFILE_PHOTO_UPLOAD_EMPTY = "FILE_UPLOAD_FAILED";

/**
 * Uploads a profile photo to egov-filestore under the state-level tenant
 * (micro-ui: `Digit.ULBService.getStateId()`) and resolves with its fileStoreId.
 */
export function useProfilePhotoUpload() {
  return useMutation<string, Error, File>({
    mutationFn: async (file) => {
      const response = await uploadFile(file, tenantId(), PROFILE_PHOTO_FILESTORE_MODULE);
      const fileStoreId = response.files?.[0]?.fileStoreId;
      if (!fileStoreId) {
        throw new Error(PROFILE_PHOTO_UPLOAD_EMPTY);
      }
      return fileStoreId;
    },
  });
}
