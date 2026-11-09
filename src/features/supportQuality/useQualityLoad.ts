import { useEffect, useState } from "react";
import i18n from "@/i18n";
import { getApiErrorMessage } from "@/services/apiClient";

export function useQualityLoad<T>(load: (signal: AbortSignal) => Promise<T>, poll = false) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(null);
    void load(controller.signal).then(value => { if (!controller.signal.aborted) setData(value); })
      .catch(err => { if (!controller.signal.aborted) setError(getApiErrorMessage(err, i18n.t("quality.loadError", { ns: "support", defaultValue: "Không thể tải dữ liệu. Vui lòng thử lại." }))); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [load, revision]);
  useEffect(() => {
    if (!poll) return;
    const timer = window.setInterval(() => setRevision(x => x + 1), 30000);
    return () => window.clearInterval(timer);
  }, [poll]);
  return { data, loading, error, reload: () => setRevision(x => x + 1) };
}
