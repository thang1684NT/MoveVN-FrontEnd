import type { ReactNode } from "react";

export type PromotionSummaryStat = {
  hint?: string;
  icon?: ReactNode;
  label: string;
  tone?: "amber" | "emerald" | "white";
  value: string;
};

type PromotionSummaryBannerProps = {
  action?: ReactNode;
  description?: string;
  eyebrow: string;
  stats?: PromotionSummaryStat[];
  title: string;
};

/** Banner tổng quan gradient, dùng chung cho các trang voucher của khách hàng. */
export default function PromotionSummaryBanner({
  action,
  description,
  eyebrow,
  stats = [],
  title,
}: PromotionSummaryBannerProps) {
  return (
    <section className="relative z-0 overflow-hidden rounded-3xl bg-gradient-to-r from-brand-800 via-brand-700 to-indigo-600 p-6 text-white shadow-xl shadow-brand-900/15 sm:p-8">
      <span className="pointer-events-none absolute -right-16 -bottom-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
      <span className="pointer-events-none absolute right-1/3 -top-16 h-48 w-48 rounded-full bg-fuchsia-400/20 blur-2xl" />

      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-300 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
            {eyebrow}
          </span>
          <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{title}</h2>
          {description && <p className="mt-2 text-sm leading-6 text-white/75">{description}</p>}
          {action && <div className="mt-4 flex flex-wrap items-center gap-3">{action}</div>}
        </div>

        {stats.length > 0 && (
          <div className="grid w-full gap-3 sm:grid-cols-3 lg:w-auto lg:min-w-[420px]">
            {stats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                <div className="flex items-center gap-2">
                  {stat.icon && (
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/15 text-amber-300">
                      {stat.icon}
                    </span>
                  )}
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">{stat.label}</span>
                </div>
                <p className="mt-2 text-xl font-black tracking-tight text-white">{stat.value}</p>
                {stat.hint && <p className="mt-0.5 text-[11px] text-white/60">{stat.hint}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
