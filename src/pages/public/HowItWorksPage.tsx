import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CalendarCheck, CarFront, ClipboardCheck, Search } from "lucide-react";
import PromoTrapezoids from "@/components/home/PromoTrapezoids";

const steps = [
  { icon: Search, key: "search" },
  { icon: ClipboardCheck, key: "check" },
  { icon: CalendarCheck, key: "book" },
  { icon: CarFront, key: "handover" },
] as const;

export default function HowItWorksPage() {
  const { t } = useTranslation("howItWorks");

  return (
    <div className="bg-gradient-to-br from-app-page-start via-white to-app-page-end text-text-primary dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white min-h-screen overflow-x-clip transition-colors duration-300">
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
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
            <Link
              to="/vehicle"
              className="ui-primary mt-8 inline-flex h-12 items-center justify-center !rounded-xl px-6 text-sm font-bold transition-[background-color,box-shadow] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
            >
              {t("cta")}
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <article key={step.key} className="rounded border border-ui-border bg-surface-card p-6 dark:border-ui-border dark:bg-surface-base/70 shadow-[0_12px_40px_-4px_rgba(124,58,237,0.18)] dark:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.25)] transition hover:scale-[1.02] duration-300">
                  <Icon className="h-8 w-8 text-[color:var(--color-action)] dark:text-brand-300" />
                  <h2 className="mt-5 text-sm font-bold uppercase tracking-wider">{t(`steps.${step.key}.title`)}</h2>
                  <p className="mt-3 text-sm leading-7 text-text-secondary dark:text-text-muted">{t(`steps.${step.key}.text`)}</p>
                </article>
              );
            })}
          </div>
        </div>

        <PromoTrapezoids />
      </section>
    </div>
  );
}
