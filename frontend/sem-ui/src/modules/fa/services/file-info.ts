/**
 * The headers of a stored file. They carry its name and size, which the file store's own API doesn't
 * give. The body is not read. `fetch`, not apiClient: the file is on another origin with a signed URL,
 * which a login token would break.
 */
export async function fetchFileHeaders(url: string): Promise<Headers> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`File not available: ${response.status}`);
  }
  await response.body?.cancel();
  return response.headers;
}
