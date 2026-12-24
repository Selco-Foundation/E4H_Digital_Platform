import { apiClient } from "@/shared";

/** One stored file's content, through the filestore API. */
export async function downloadFilestoreFile(fileStoreId: string, tenantId: string): Promise<Blob> {
  const { data } = await apiClient.get<Blob>("/filestore/v1/files/file", {
    params: { tenantId, fileStoreId },
    responseType: "blob",
  });
  return data;
}
