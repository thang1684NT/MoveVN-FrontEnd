export const PENDING_MARKER_SCHEME = "cms-pending-image://";

export const MAX_PENDING_IMAGES = 100;
export const WARN_PENDING_IMAGES = 50;

export type PendingImage = {
  clientId: string;
  file: File;
  previewUrl: string;
};

export type AddedPendingImage = {
  clientId: string;
  previewUrl: string;
};

export function createPendingMarker(clientId: string): string {
  return `${PENDING_MARKER_SCHEME}${clientId}`;
}

/**
 * Collects pending image ids referenced by HTML, from both the in-editor form
 * (<img src="blob:..."> matched against the pending registry) and the save-time
 * marker form (cms-pending-image://...). Used to drop files removed before Save.
 */
export function collectPendingClientIds(
  html: string | null | undefined,
  pending: PendingImage[],
): string[] {
  if (!html) return [];
  const ids = new Set<string>();
  const byPreview = new Map(pending.map((p) => [p.previewUrl, p.clientId] as const));
  const blobRegex = /src="(blob:[^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = blobRegex.exec(html)) !== null) {
    const clientId = byPreview.get(match[1]);
    if (clientId) ids.add(clientId);
  }
  const schemeRegex = new RegExp(`${PENDING_MARKER_SCHEME}([A-Za-z0-9_-]+)`, "g");
  while ((match = schemeRegex.exec(html)) !== null) {
    if (match[1] && pending.some((p) => p.clientId === match![1])) ids.add(match[1]);
  }
  return [...ids];
}

/** Replaces in-editor blob previews with save-time markers before submit. */
export function replacePreviewsWithMarkers(html: string, pending: PendingImage[]): string {
  let next = html;
  for (const item of pending) {
    if (!item.previewUrl || !next.includes(item.previewUrl)) continue;
    next = next.split(item.previewUrl).join(createPendingMarker(item.clientId));
  }
  return next;
}

/** Replaces save-time markers with real Cloudinary URLs after a successful save. */
export function applyUploadedUrls(
  html: string,
  uploaded: Array<{ clientId: string; url: string }>,
): string {
  let next = html;
  for (const item of uploaded) {
    const marker = createPendingMarker(item.clientId);
    if (next.includes(marker)) next = next.split(marker).join(item.url);
  }
  return next;
}

/** Restores in-editor blob previews for markers that failed to upload (retry path). */
export function restorePreviewsForFailed(html: string, pending: PendingImage[]): string {
  let next = html;
  for (const item of pending) {
    const marker = createPendingMarker(item.clientId);
    if (item.previewUrl && next.includes(marker)) {
      next = next.split(marker).join(item.previewUrl);
    }
  }
  return next;
}
