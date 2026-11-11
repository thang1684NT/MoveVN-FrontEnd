import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

export default function TableNote({ text }: { text?: string | null }) {
  const { t } = useTranslation("common");
  if (!text?.trim()) return <span className="text-slate-300 dark:text-text-muted">—</span>;
  const style = "whitespace-pre-line break-words text-xs leading-5 text-text-muted dark:text-text-muted";
  if (text.length <= 72) return <p className={style}>{text}</p>;
  return <details className="group/note">
    <summary className="cursor-pointer list-none rounded-md [&::-webkit-details-marker]:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" title={t("tableToggleHint")}>
      <p className={`${style} line-clamp-2 group-open/note:line-clamp-none`}>{text}</p>
      <span className="mt-1 inline-flex items-center gap-1 text-caption font-medium text-brand-600 dark:text-brand-300">
        <span className="group-open/note:hidden">{t("tableExpandAll")}</span><span className="hidden group-open/note:inline">{t("tableCollapse")}</span>
        <ChevronDown aria-hidden="true" className="h-3 w-3 transition-transform group-open/note:rotate-180" />
      </span>
    </summary>
  </details>;
}
