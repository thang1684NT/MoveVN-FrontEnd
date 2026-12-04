import { useEffect, useState } from "react";
import { fetchDocumentImageObjectUrl, isBackendDocumentPath } from "@/services/documentImage";

/**
 * Resolves a document reference into something an <img> can render.
 * Absolute URLs (legacy responses, local upload previews) pass through unchanged.
 * Object URLs created here are revoked when the source changes or the component unmounts.
 */
export default function useDocumentImage(src?: string | null): string | null {
  const [resolved, setResolved] = useState<string | null>(null);

  useEffect(() => {
    if (!src) {
      setResolved(null);
      return;
    }

    if (!isBackendDocumentPath(src)) {
      setResolved(src);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    setResolved(null);

    fetchDocumentImageObjectUrl(src, controller.signal)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setResolved(url);
      })
      .catch(() => {
        if (active) setResolved(null);
      });

    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [src]);

  return resolved;
}
