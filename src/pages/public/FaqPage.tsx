import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeftRight,
  CalendarCheck,
  CalendarX,
  Car,
  CircleHelp,
  ClipboardList,
  CreditCard,
  KeyRound,
  Rocket,
  Search,
  Settings2,
  Store,
  Undo2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Button from "@/components/common/Button";
import EmptyState from "@/components/common/EmptyState";
import PublicPageCallout from "@/components/home/PublicPageCallout";
import { setCmsPageMeta } from "@/features/cms/utils/seo";
import { getCmsPageNavigation } from "@/features/cms/services/cmsService";
import type { CmsPageNavigationItem } from "@/features/cms/types";
import { useAuthStore } from "@/features/auth/hooks/useAuth";

const TOPIC_ICONS: Record<string, LucideIcon> = {
  "tong-quan-chu-xe": Store,
  "dang-xe": Car,
  "quan-ly-xe": Settings2,
  "quan-ly-don-thue": ClipboardList,
  "nhan-tra-xe-chu-xe": ArrowLeftRight,
  "thanh-toan-chu-xe": Wallet,
  "huy-don-chu-xe": CalendarX,
  "bat-dau": Rocket,
  "tim-va-thue-xe": Search,
  "dat-xe": CalendarCheck,
  "thanh-toan-khach": CreditCard,
  "nhan-tra-xe-khach": KeyRound,
  "huy-don-khach": Undo2,
  "khi-co-van-de": CircleHelp,
};

const TOPIC_IMAGES: Record<string, string> = {
  "bat-dau": "/images/1.png",
  "bat-dau-v2": "/images/1.png",
  "tim-va-thue-xe": "/images/2.png",
  "tim-va-thue-xe-v2": "/images/2.png",
  "dat-xe": "/images/3.png",
  "dat-xe-v2": "/images/3.png",
  "thanh-toan-khach": "/images/4.png",
  "thanh-toan-khach-v2": "/images/4.png",
  "nhan-tra-xe-khach": "/images/5.png",
  "nhan-tra-xe-khach-v2": "/images/5.png",
  "khi-co-van-de": "/images/6.png",
  "khi-co-van-de-v2": "/images/6.png",
  "tong-quan-chu-xe": "/images/7.png",
  "tong-quan-chu-xe-v2": "/images/7.png",
  "dang-xe": "/images/8.png",
  "dang-xe-v2": "/images/8.png",
  "quan-ly-xe": "/images/9.png",
  "quan-ly-xe-v2": "/images/9.png",
  "quan-ly-don-thue": "/images/10.png",
  "quan-ly-don-thue-v2": "/images/10.png",
  "nhan-tra-xe-chu-xe": "/images/11.png",
  "nhan-tra-xe-chu-xe-v2": "/images/11.png",
  "thanh-toan-chu-xe": "/images/12.png",
  "thanh-toan-chu-xe-v2": "/images/12.png",
};

type FaqTab = "CUSTOMER" | "OWNER";

const TABS: Array<{ value: FaqTab; label: string }> = [
  { value: "CUSTOMER", label: "Khách thuê" },
  { value: "OWNER", label: "Chủ xe" },
];

function TopicIcon({ slug }: { slug: string }) {
  const imageSrc = TOPIC_IMAGES[slug];
  if (imageSrc) {
    return (
      <span className="inline-flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-brand-100 dark:bg-brand-900/30">
        <img src={imageSrc} alt="" className="h-16 w-16 object-cover" />
      </span>
    );
  }
  const Icon = TOPIC_ICONS[slug] ?? CircleHelp;
  return (
    <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-[color:var(--color-action)] dark:bg-brand-900/30 dark:text-brand-300">
      <Icon className="h-8 w-8" />
    </span>
  );
}

function TopicSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="animate-pulse rounded-xl border border-ui-border bg-surface-card p-6 dark:border-ui-border dark:bg-surface-base/70">
          <div className="h-11 w-11 rounded-xl bg-surface-subtle dark:bg-surface-elevated" />
          <div className="mt-4 h-5 w-2/3 rounded bg-surface-subtle dark:bg-surface-elevated" />
          <div className="mt-2 h-4 w-full rounded bg-surface-subtle dark:bg-surface-elevated" />
        </div>
      ))}
    </div>
  );
}

export default function FaqPage() {
  const activeRole = useAuthStore((s) => s.activeRole);
  const [tab, setTab] = useState<FaqTab>(activeRole === "Owner" ? "OWNER" : "CUSTOMER");
  const [topics, setTopics] = useState<CmsPageNavigationItem[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");

  const load = useCallback((category: FaqTab) => {
    setStatus("loading");
    getCmsPageNavigation("FAQ", category)
      .then((items) => {
        setTopics(items);
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  useEffect(() => {
    setCmsPageMeta({
      title: "Hỏi và trả lời",
      description: "Giải đáp cách MoveVN hoạt động và hướng dẫn sử dụng cho khách thuê và chủ xe.",
      canonicalPath: "/faq",
    });
    load("CUSTOMER");
  }, [load]);

  function switchTab(next: FaqTab) {
    if (next === tab) return;
    setTab(next);
    setTopics([]);
    load(next);
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-gradient-to-br from-app-page-start via-white to-app-page-end text-text-primary dark:from-app-dark-start dark:via-black dark:to-app-dark-end dark:text-white transition-colors duration-300">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 pt-10 pb-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[color:var(--color-action)] dark:text-brand-300">
            Trung tâm trợ giúp
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Hỏi và trả lời</h1>
          <p className="mt-4 text-base leading-8 text-text-secondary dark:text-text-secondary">
            Giải đáp cách MoveVN hoạt động và hướng dẫn sử dụng cho khách thuê và chủ xe.
          </p>
          <div className="mt-6 inline-flex rounded-xl border border-ui-border bg-surface-card p-1 dark:border-ui-border dark:bg-surface-base/70">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => switchTab(t.value)}
                aria-pressed={tab === t.value}
                className={`inline-flex min-h-10 items-center justify-center !rounded-lg px-6 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${
                  tab === t.value
                    ? "ui-primary"
                    : "text-text-secondary hover:bg-surface-subtle dark:text-text-muted dark:hover:bg-surface-elevated"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-10">
          {status === "loading" ? (
            <TopicSkeleton />
          ) : status === "error" ? (
            <div className="py-10 text-center">
              <p className="text-text-muted">Không thể tải danh mục hỏi đáp. Vui lòng thử lại.</p>
              <div className="mt-4">
                <Button onClick={() => load(tab)}>Thử lại</Button>
              </div>
            </div>
          ) : topics.length === 0 ? (
            <EmptyState
              title="Chưa có nội dung hỏi đáp"
              description="Danh mục này đang được cập nhật. Vui lòng quay lại sau."
            />
          ) : (
            <div className="relative left-1/2 mt-10 w-screen max-w-none -translate-x-1/2 px-4 sm:px-8">
              <div className="mx-auto grid w-full max-w-[1600px] gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {topics.map((topic) => (
                  <Link key={topic.slug} to={`/faq/${topic.slug}`} className="group block h-full rounded-2xl px-6 py-8 transition-colors duration-200 hover:bg-surface-card/70 dark:hover:bg-surface-elevated">
                    <TopicIcon slug={topic.slug} />
                    <h2 className="mt-5 text-xl font-bold text-text-primary dark:text-white">{topic.title}</h2>
                    {topic.description ? (
                      <p className="mt-3 line-clamp-3 text-sm leading-7 text-text-secondary dark:text-text-muted">
                        {topic.description}
                      </p>
                    ) : null}
                    <span className="mt-4 block text-sm font-semibold text-[color:var(--color-action)] dark:text-brand-300">
                      Xem các câu hỏi →
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        <PublicPageCallout variant="support" />
      </div>
    </div>
  );
}
