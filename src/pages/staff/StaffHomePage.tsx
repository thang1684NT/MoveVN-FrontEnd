import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CarFront,
  ClipboardCheck,
  FileCheck2,
  Headphones,
  IdCard,
  Scale,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import SectionPanel from "@/components/dashboard/SectionPanel";
import StatCard from "@/components/dashboard/StatCard";

// Giá trị label/description là key i18n trong namespace "staff", không phải text hiển thị.
const operations = [
  {
    descriptionKey: "home.operations.vehicles.description",
    href: "/staff/vehicles",
    icon: CarFront,
    labelKey: "home.operations.vehicles.label",
  },
  {
    descriptionKey: "home.operations.driverLicense.description",
    href: "/staff/driver-license-verifications",
    icon: FileCheck2,
    labelKey: "home.operations.driverLicense.label",
  },
  {
    descriptionKey: "home.operations.nationalId.description",
    href: "/staff/national-id-verifications",
    icon: IdCard,
    labelKey: "home.operations.nationalId.label",
  },
  {
    descriptionKey: "home.operations.supportTickets.description",
    href: "/staff/support-tickets",
    icon: Headphones,
    labelKey: "home.operations.supportTickets.label",
  },
  {
    descriptionKey: "home.operations.disputes.description",
    href: "/staff/disputes",
    icon: Scale,
    labelKey: "home.operations.disputes.label",
  },
  {
    descriptionKey: "home.operations.withdrawals.description",
    href: "/staff/withdrawals",
    icon: WalletCards,
    labelKey: "home.operations.withdrawals.label",
  },
];

export default function StaffHomePage() {
  const { t } = useTranslation("staff");
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <DashboardHeader
        eyebrow={t("home.eyebrow")}
        title={t("home.title")}
        description={t("home.description")}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          icon={ClipboardCheck}
          label={t("home.stats.approval.label")}
          tone="brand"
          value={t("home.stats.approval.value")}
          description={t("home.stats.approval.description")}
        />
        <StatCard
          icon={Headphones}
          label={t("home.stats.support.label")}
          tone="blue"
          value={t("home.stats.support.value")}
          description={t("home.stats.support.description")}
        />
        <StatCard
          icon={ShieldCheck}
          label={t("home.stats.trust.label")}
          tone="emerald"
          value={t("home.stats.trust.value")}
          description={t("home.stats.trust.description")}
        />
      </div>

      <SectionPanel
        title={t("home.workbench.title")}
        description={t("home.workbench.description")}
        contentClassName="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
      >
        {operations.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className="group flex min-h-[128px] flex-col justify-between rounded-md border border-ui-border bg-surface-base/60 p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-surface-card hover:shadow-md hover:shadow-slate-950/10"
          >
            <div className="flex items-start gap-3">
              <span className="rounded-md bg-surface-card p-2 text-brand-700 ring-1 ring-slate-200 transition group-hover:ring-brand-200">
                <item.icon className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-semibold text-text-primary">{t(item.labelKey)}</h2>
                <p className="mt-1 text-sm leading-5 text-text-secondary">{t(item.descriptionKey)}</p>
              </div>
            </div>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
              {t("home.openTask")}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </SectionPanel>
    </div>
  );
}
