/**
 * One installation report's file. Filestore hands out a direct object-storage URL, not an API
 * endpoint, so this is a plain fetch without the API client's auth.
 */
export async function fetchInstallationReportFile(url: string): Promise<Blob> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Installation report download failed (${response.status})`);
  }
  return response.blob();
}
