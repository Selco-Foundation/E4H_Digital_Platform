import { apiClient } from "@/shared";
import type { AxiosProgressEvent } from "axios";

interface FileStoreResponse {
  files?: Array<{
    fileStoreId?: string;
    masterFileStoreId?: string;
  }>;
}

export async function uploadIncidentFile(
  file: File,
  tenantId: string,
  accessToken: string,
  /** Called as the file is sent, so the caller can show how far it has got. */
  onUploadProgress?: (event: AxiosProgressEvent) => void,
): Promise<{ fileStoreId: string; masterFileStoreId?: string }> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  formData.append("tenantId", tenantId);
  formData.append("module", "Incident");

  const { data } = await apiClient.post<FileStoreResponse>(
    "/filestore/v1/files",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
        Authorization: `Bearer ${accessToken}`,
      },
      onUploadProgress,
    },
  );

  const uploaded = data.files?.[0];
  if (!uploaded?.fileStoreId) {
    throw new Error("FILE_UPLOAD_FAILED");
  }

  return {
    fileStoreId: uploaded.fileStoreId,
    masterFileStoreId: uploaded.masterFileStoreId,
  };
}

export async function uploadIncidentVideo(
  file: File,
  tenantId: string,
  accessToken: string,
  /** Called as the file is sent, so the caller can show how far it has got. */
  onUploadProgress?: (event: AxiosProgressEvent) => void,
): Promise<{ fileStoreId: string; masterFileStoreId?: string }> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  formData.append("tenantId", tenantId);
  formData.append("module", "Incident");

  const { data } = await apiClient.post<FileStoreResponse>(
    "/im-services/v2/video/upload",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
        Authorization: `Bearer ${accessToken}`,
      },
      timeout: 600_000,
      onUploadProgress,
    },
  );

  const uploaded = data.files?.[0];
  if (!uploaded?.fileStoreId) {
    throw new Error("VIDEO_UPLOAD_FAILED");
  }

  return {
    fileStoreId: uploaded.fileStoreId,
    masterFileStoreId: uploaded.masterFileStoreId,
  };
}
