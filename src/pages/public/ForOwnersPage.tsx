import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BadgeCheck, Banknote, CarFront, FileCheck2 } from "lucide-react";
import PublicPageCallout from "@/components/home/PublicPageCallout";

const benefits = [
  { icon: Banknote, key: "income" },
  { icon: FileCheck2, key: "process" },
  { icon: BadgeCheck, key: "manage" },
] as const;

const requirementKeys = ["account", "verification", "listing"] as const;

export default function ForOwnersPage() {
  const { t } = useTranslation("forOwners");

  return (
    <div className="bg-gradient-to-br from-app-page-start via-white to-app-page-end text-text-primary dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white min-h-screen overflow-x-clip transition-colors duration-300">
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1fr_420px] lg:items-center">
          <div>
            <p className="text-sm sm:text-base font-bold uppercase tracking-[0.25em] text-[color:var(--color-action)] dark:text-brand-300">
              {t("eyebrow")}
            </p>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-text-primary dark:text-white sm:text-5xl lg:text-[56px]">
              {t("titlePrefix")}
              <span className="text-gradient">{t("titleHighlight")}</span>
              {t("titleSuffix")}
            </h1>
            <p className="mt-6 text-base leading-8 text-text-secondary dark:text-text-secondary">
              {t("description")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/register-owner"
                className="ui-primary inline-flex h-12 items-center justify-center !rounded-xl px-6 text-sm font-bold transition-[background-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
              >
                {t("ctaRegister")}
              </Link>
              <Link
                to="/how-it-works"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-ui-border-strong px-6 text-sm font-bold text-text-primary transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-[color:var(--color-action)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:border-ui-border dark:text-text-primary dark:hover:bg-brand-900/30 dark:hover:text-brand-300"
              >
                {t("ctaHowItWorks")}
              </Link>
            </div>
          </div>

          <div className="rounded border border-ui-border bg-surface-card p-8 dark:border-ui-border dark:bg-surface-base/70 shadow-[0_12px_40px_-4px_rgba(124,58,237,0.18)] dark:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.25)]">
            <CarFront className="h-10 w-10 text-[color:var(--color-action)] dark:text-brand-300" />
            <h2 className="mt-5 text-xl font-bold uppercase tracking-tight">{t("requirements.title")}</h2>
            <ul className="mt-5 space-y-3 text-sm leading-7 text-text-secondary dark:text-text-muted">
              {requirementKeys.map((key) => (
                <li key={key}>{t(`requirements.items.${key}`)}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {benefits.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.key} className="rounded border border-ui-border bg-surface-card p-6 dark:border-ui-border dark:bg-surface-base/70 shadow-[0_12px_40px_-4px_rgba(124,58,237,0.18)] dark:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.25)] transition hover:scale-[1.02] duration-300">
                <Icon className="h-8 w-8 text-[color:var(--color-action)] dark:text-brand-300" />
                <h2 className="mt-5 text-sm font-bold uppercase tracking-wider">{t(`benefits.${item.key}.title`)}</h2>
                <p className="mt-3 text-sm leading-7 text-text-secondary dark:text-text-muted">{t(`benefits.${item.key}.text`)}</p>
              </article>
            );
          })}
        </div>

        <PublicPageCallout variant="owners" />
      </section>
    </div>
  );
}
