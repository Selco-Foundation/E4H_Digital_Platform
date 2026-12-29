import { fetchFileUrls, getFileName, tenantId, type AuthUser } from "@/shared";
import { fetchFileHeaders } from "../services/file-info";
import { dispositionFileName, readableSize } from "../utils/files";

export interface StoredFile {
  url: string;
  name: string;
  /** "" when the file store doesn't say. */
  size: string;
}

async function loadFile(id: string, accessToken: string, user?: AuthUser | null): Promise<StoredFile | undefined> {
  const url = (await fetchFileUrls([id], tenantId(), accessToken, user)).fileStoreIds?.[0]?.url;
  if (!url) {
    return undefined;
  }
  try {
    const headers = await fetchFileHeaders(url);
    return {
      url,
      name: dispositionFileName(headers.get("content-disposition")) || getFileName(url),
      size: readableSize(Number(headers.get("content-length"))),
    };
  } catch {
    // Only the size and proper name are missing; the file may still open.
    return { url, name: getFileName(url), size: "" };
  }
}

/** The files with these file store ids. One that can't be found is left out, so the rest still show. */
export async function loadFiles(
  ids: string[],
  accessToken: string,
  user?: AuthUser | null,
): Promise<Map<string, StoredFile>> {
  const files = new Map<string, StoredFile>();
  await Promise.all(
    [...new Set(ids)].map(async (id) => {
      try {
        const file = await loadFile(id, accessToken, user);
        if (file) {
          files.set(id, file);
        }
      } catch (error) {
        console.error(`Failed to load file ${id}`, error);
      }
    }),
  );
  return files;
}
