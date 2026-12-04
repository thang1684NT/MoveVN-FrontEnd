import { apiClient } from "./apiClient";

const DOCUMENT_PATH_PREFIX = "/api/documents/";

/**
 * Sensitive documents are referenced by an authenticated backend path. Legacy absolute
 * Cloudinary URLs are still passed through so the UI keeps working during rollout.
 */
export function isBackendDocumentPath(src?: string | null): boolean {
  return typeof src === "string" && src.startsWith(DOCUMENT_PATH_PREFIX);
}

/** Loads a protected document image with the caller's bearer token and returns an object URL. */
export async function fetchDocumentImageObjectUrl(src: string, signal?: AbortSignal): Promise<string> {
  const { data } = await apiClient.get<Blob>(src, { responseType: "blob", signal });
  return URL.createObjectURL(data);
}
