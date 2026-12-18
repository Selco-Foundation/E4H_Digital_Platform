/** What storage says about a file: its download name, type and size, as response headers. */
export interface FileHeaders {
  contentDisposition: string | null;
  contentType: string | null;
  contentLength: string | null;
}

function readHeaders(response: Response): FileHeaders {
  return {
    contentDisposition: response.headers.get("content-disposition"),
    contentType: response.headers.get("content-type"),
    contentLength: response.headers.get("content-length"),
  };
}

/**
 * The headers of a file at a filestore URL (direct object storage, so a plain fetch). Asks with
 * HEAD; a store that refuses HEAD is asked with GET, whose body is then dropped.
 */
export async function fetchFileHeaders(url: string): Promise<FileHeaders> {
  try {
    const response = await fetch(url, { method: "HEAD" });
    if (response.ok) {
      return readHeaders(response);
    }
  } catch {
    // Falls through to GET.
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`File details request failed (${response.status})`);
  }
  void response.body?.cancel();
  return readHeaders(response);
}
