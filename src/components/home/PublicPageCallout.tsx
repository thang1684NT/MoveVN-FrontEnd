import { ArrowRight, Headphones, Mail, MessageSquare } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuthStore } from "@/features/auth/hooks/useAuth";
import { getDashboardPath } from "@/features/auth/utils/roleRedirect";

const ticketPaths: Record<string, string> = {
  Customer: "/customer/support-tickets",
  Owner: "/owner/support-tickets",
  Admin: "/admin/support-tickets",
  Staff: "/staff/support-tickets",
};

export default function PublicPageCallout({ variant }: { variant: "owners" | "support" }) {
  const { t } = useTranslation("promo");
  const user = useAuthStore((state) => state.user);
  const activeRole = useAuthStore((state) => state.activeRole);
  const roles = user?.roles ?? [];
  const role = activeRole && roles.includes(activeRole) ? activeRole : roles[0];

  if (variant === "owners") {
    const ownerPath = !user ? "/register-owner"
      : roles.includes("Owner") ? "/owner/vehicles"
      : roles.includes("Customer") ? "/become-owner"
      : getDashboardPath(roles);

    return (
      <section className="mt-16 overflow-hidden rounded-3xl border border-brand-100 bg-surface-card dark:border-ui-border">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative min-h-72 overflow-hidden">
            <img src="/images/faq-promo-owner.jpg" alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <p className="absolute inset-x-0 bottom-0 p-8 text-2xl font-bold text-white sm:text-3xl">{t("callout.owners.overlayTitle")}</p>
          </div>
          <div className="p-6 sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">{t("callout.owners.eyebrow")}</p>
            <h2 className="mt-3 text-2xl font-bold text-text-primary sm:text-3xl">{t("callout.owners.title")}</h2>
            <ol className="mt-6 space-y-4 text-sm text-text-secondary">
              {[
                t("callout.owners.steps.profile"),
                t("callout.owners.steps.vehicle"),
                t("callout.owners.steps.review"),
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">{index + 1}</span>
                  <span className="pt-0.5 leading-6">{step}</span>
                </li>
              ))}
            </ol>
            <Link to={ownerPath} className="ui-primary mt-7 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold">
              {roles.includes("Owner")
                ? t("callout.owners.ctaManage")
                : user && !roles.includes("Customer")
                  ? t("callout.owners.ctaDashboard")
                  : t("callout.owners.ctaStart")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const ticketPath = role && ticketPaths[role] ? ticketPaths[role] : "/login";
  const isOperator = role === "Admin" || role === "Staff";

  return (
    <section className="mt-16 rounded-3xl border border-brand-100 bg-brand-50/60 p-6 dark:border-ui-border dark:bg-brand-950/30 sm:p-10">
      <div className="flex items-center gap-3 text-primary"><Headphones className="h-6 w-6" /><span className="text-xs font-semibold uppercase tracking-widest">{t("callout.support.eyebrow")}</span></div>
      <h2 className="mt-4 text-2xl font-bold text-text-primary sm:text-3xl">{t("callout.support.title")}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-7 text-text-secondary">{t("callout.support.description")}</p>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-ui-border bg-surface-card p-6">
          <MessageSquare className="h-6 w-6 text-primary" />
          <h3 className="mt-3 text-lg font-semibold text-text-primary">{isOperator ? t("callout.support.ticketOperatorTitle") : t("callout.support.ticketTitle")}</h3>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{isOperator ? t("callout.support.ticketOperatorDescription") : t("callout.support.ticketDescription")}</p>
          <Link to={ticketPath} className="ui-primary mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold">{user ? t("callout.support.ticketCta") : t("callout.support.ticketSignInCta")}<ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="rounded-2xl border border-ui-border bg-surface-card p-6">
          <Mail className="h-6 w-6 text-primary" />
          <h3 className="mt-3 text-lg font-semibold text-text-primary">{t("callout.support.emailTitle")}</h3>
          <p className="mt-2 text-sm leading-6 text-text-secondary">{t("callout.support.emailDescription")}</p>
          <a href="mailto:support@movevn.com" className="mt-5 inline-flex min-h-11 items-center gap-2 break-all text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">support@movevn.com<ArrowRight className="h-4 w-4 shrink-0" /></a>
        </div>
      </div>
    </section>
  );
}
