import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/utils/cn";

function VietnamFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 30 20" className={className} aria-hidden="true" focusable="false">
      <rect width="30" height="20" fill="#DA251D" />
      <polygon
        fill="#FFED00"
        points="15,4 16.41,8.06 20.71,8.15 17.28,10.74 18.53,14.85 15,12.4 11.47,14.85 12.72,10.74 9.29,8.15 13.59,8.06"
      />
    </svg>
  );
}

function UnitedKingdomFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 30" className={className} aria-hidden="true" focusable="false">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="3" />
      <path d="M30,0 V30 M0,15 H60" stroke="#fff" strokeWidth="10" />
      <path d="M30,0 V30 M0,15 H60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

type LanguageSwitcherProps = {
  className?: string;
};

/**
 * Nút chuyển ngôn ngữ VI ⇄ EN cho header (public + dashboard sau này).
 * Ngôn ngữ được lưu vào localStorage qua i18next-browser-languagedetector.
 */
export default function LanguageSwitcher({ className }: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation();
  const current = i18n.resolvedLanguage === "en" ? "en" : "vi";
  const next = current === "vi" ? "en" : "vi";
  const nextTitle = next === "en" ? t("layout:nav.switchToEnglish") : t("layout:nav.switchToVietnamese");

  return (
    <button
      type="button"
      aria-label={nextTitle}
      title={nextTitle}
      onClick={() => void i18n.changeLanguage(next)}
      className={cn(
        "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-ui-border text-text-secondary transition-colors hover:border-brand-300 hover:text-brand-700 dark:border-ui-border dark:text-text-secondary dark:hover:border-brand-600 dark:hover:text-brand-200",
        className,
      )}
    >
      <Globe className="h-[18px] w-[18px]" aria-hidden="true" />
      <span
        aria-hidden="true"
        className="absolute -right-1 -top-1 block h-[13px] w-[19px] overflow-hidden rounded-[3px] shadow-[0_0_0_2px_#fff] dark:shadow-[0_0_0_2px_#121b2b]"
      >
        {current === "en" ? <UnitedKingdomFlag className="h-full w-full" /> : <VietnamFlag className="h-full w-full" />}
      </span>
    </button>
  );
}