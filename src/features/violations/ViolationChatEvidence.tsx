import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getChatEvidenceImage, type ChatViolationEvidence } from "./violationService";

function EvidenceImage({ reportId, index }: { reportId: string; index: number }) {
  const { t } = useTranslation("violations");
  const [source, setSource] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    let url: string | undefined;
    getChatEvidenceImage(reportId, index, abort.signal).then(({ data }) => {
      if (abort.signal.aborted) return;
      url = URL.createObjectURL(data);
      setSource(url);
    }).catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => {
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [reportId, index]);
  const label = t("ui.evidenceOpen", { index: index + 1 });
  if (failed) return <span className="text-text-muted">{t("chat.imageUnavailable")}</span>;
  if (!source) return <span className="text-text-muted">{label}…</span>;
  return <a href={source} target="_blank" rel="noreferrer"><img src={source} alt={label} className="max-h-48 rounded-lg object-contain" /></a>;
}

export default function ViolationChatEvidence({ reportId, evidence }: { reportId: string; evidence: ChatViolationEvidence }) {
  const { t, i18n } = useTranslation("violations");
  return <section className="mt-5 space-y-2 rounded-xl border border-ui-border p-4 text-sm">
    <h3 className="font-semibold">{t("chat.evidenceTitle")}</h3>
    <p className="text-text-secondary">{t("chat.sender", { id: evidence.senderId })} · {new Date(evidence.sentAt).toLocaleString(i18n.language)}</p>
    {evidence.content && <blockquote className="whitespace-pre-wrap break-words">{evidence.content}</blockquote>}
    <div className="flex flex-wrap gap-3">{Array.from({ length: evidence.attachmentCount }, (_, index) =>
      <EvidenceImage key={index} reportId={reportId} index={index} />)}</div>
  </section>;
}
