import type { FileResponse } from "../services/ingestion";

export interface NamedFile {
  name: string;
  data: Blob;
}

/** The file name in a Content-Disposition header, or "" when it has none. */
export function dispositionFileName(disposition: unknown): string {
  if (typeof disposition !== "string") {
    return "";
  }
  const encoded = /filename\*\s*=\s*UTF-8''([^;,\s]+)/i.exec(disposition)?.[1];
  if (encoded) {
    try {
      return decodeURIComponent(encoded);
    } catch {
      // Badly encoded: the plain name below may still be there.
    }
  }
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^";,\s]+))/i.exec(disposition);
  return (plain?.[1] ?? plain?.[2] ?? "").trim();
}

export function toNamedFile(response: FileResponse, fallbackName: string): NamedFile {
  return {
    name: dispositionFileName(response.headers["content-disposition"]) || fallbackName,
    data: new Blob([response.data], { type: String(response.headers["content-type"] ?? "") }),
  };
}

const SIZE_UNITS = ["B", "KB", "MB", "GB", "TB"];

/** "1.25 MB", or "" when the size is unknown. */
export function readableSize(bytes: number): string {
  if (!bytes) {
    return "";
  }
  const unit = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), SIZE_UNITS.length - 1);
  return `${Number((bytes / 1024 ** unit).toFixed(2))} ${SIZE_UNITS[unit]}`;
}
