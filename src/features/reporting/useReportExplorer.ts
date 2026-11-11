import { useEffect, useState } from "react";
import i18n from "@/i18n";
import { getApiErrorMessage } from "@/services/apiClient";
import type { ExplorerQuery } from "./types";

export function useReportExplorer<T>(fetcher: (query: ExplorerQuery, signal?: AbortSignal) => Promise<T>, query: ExplorerQuery) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const queryKey = JSON.stringify(query);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(null);
    void fetcher(JSON.parse(queryKey) as ExplorerQuery, controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(err => { if (!controller.signal.aborted) { setData(null); setError(getApiErrorMessage(err, i18n.t("explorer.loadError", { ns: "reporting" }))); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [fetcher, queryKey, retry]);
  return { data, loading, error, retry: () => setRetry(value => value + 1) };
}
