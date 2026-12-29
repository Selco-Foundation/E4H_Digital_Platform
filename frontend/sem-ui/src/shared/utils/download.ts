/**
 * Saves a file to the device instead of opening it, as micro-ui's VideoService does. The file store
 * is on another origin, where a link's `download` attribute is ignored and a video would just play.
 */
export async function downloadFile(url: string, fileName: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download failed: ${response.status}`);
  }

  saveBlob(await response.blob(), fileName);
}

/** Saves data already in the browser as a file. */
export function saveBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Give the browser time to start saving before the data is released.
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  }
}

/** The file's extension from its URL, or `fallback` when it has none. */
export function getUrlExtension(url: string, fallback: string): string {
  const path = url.split("?")[0].split("#")[0];
  const match = path.match(/\.([a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : fallback;
}
