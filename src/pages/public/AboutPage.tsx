import { Link } from "react-router-dom";
import { CheckCircle2, ShieldCheck, UsersRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import PromoTrapezoids from "@/components/home/PromoTrapezoids";

const values = [
  {
    icon: ShieldCheck,
    titleKey: "about.values.transparency.title",
    textKey: "about.values.transparency.text",
  },
  {
    icon: UsersRound,
    titleKey: "about.values.connection.title",
    textKey: "about.values.connection.text",
  },
  {
    icon: CheckCircle2,
    titleKey: "about.values.operations.title",
    textKey: "about.values.operations.text",
  },
];

export default function AboutPage() {
  const { t } = useTranslation("home");
  return (
    <div className="bg-gradient-to-br from-app-page-start via-white to-app-page-end text-text-primary dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white min-h-screen overflow-x-clip transition-colors duration-300">
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-sm sm:text-base font-bold uppercase tracking-[0.25em] text-brand-600 dark:text-brand-400">
            {t("about.eyebrow")}
          </p>
          <h1 className="mt-4 text-4xl font-bold uppercase tracking-tight sm:text-5xl">
            {t("about.titlePrefix")}{" "}
            <span className="text-brand-600 dark:text-brand-400">
              {t("about.titleHighlight")}
            </span>{" "}
            {t("about.titleSuffix")}
          </h1>
          <p className="mt-6 text-base leading-8 text-text-secondary dark:text-text-secondary">
            {t("about.description")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/vehicle"
              className="inline-flex h-12 items-center rounded bg-brand-600 px-6 text-sm font-bold text-white transition hover:bg-brand-700 shadow-md hover:shadow-lg"
            >
              {t("about.ctaVehicles")}
            </Link>
            <Link
              to="/for-owners"
              className="inline-flex h-12 items-center rounded border border-ui-border-strong px-6 text-sm font-bold text-text-primary transition hover:border-brand-300 hover:text-brand-700 dark:border-ui-border dark:text-text-primary"
            >
              {t("about.ctaOwners")}
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {values.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.titleKey} className="rounded border border-ui-border bg-surface-card p-6 dark:border-ui-border dark:bg-surface-base/70 shadow-[0_12px_40px_-4px_rgba(124,58,237,0.18)] dark:shadow-[0_12px_40px_-4px_rgba(139,92,246,0.25)] transition hover:scale-[1.02] duration-300">
                <Icon className="h-8 w-8 text-brand-600 dark:text-brand-400" />
                <h2 className="mt-5 text-sm font-bold uppercase tracking-wider">{t(item.titleKey)}</h2>
                <p className="mt-3 text-sm leading-7 text-text-secondary dark:text-text-muted">{t(item.textKey)}</p>
              </article>
            );
          })}
        </div>

        <PromoTrapezoids />
      </section>
    </div>
  );
}
