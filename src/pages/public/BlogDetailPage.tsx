import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
} from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { findBlogPost, getBlogPosts } from "@/features/blog/blogPosts";

export default function BlogDetailPage() {
  const { t, i18n } = useTranslation("blog");
  const { slug } = useParams();
  const post = findBlogPost(slug, i18n.resolvedLanguage);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [slug]);

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  const relatedPosts = getBlogPosts(i18n.resolvedLanguage)
    .filter((candidate) => candidate.slug !== post.slug)
    .slice(0, 3);

  return (
    <main className="min-h-screen bg-surface-card text-text-primary dark:bg-surface-base dark:text-white">
      <article>
        <header className="border-b border-ui-border bg-surface-base dark:border-ui-border dark:bg-surface-base">
          <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-sm font-bold text-text-secondary transition hover:text-brand-700 dark:text-text-secondary dark:hover:text-brand-300"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("detail.back")}
            </Link>

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <span className="rounded-full bg-brand-50 px-3 py-1.5 font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                {post.category}
              </span>
              <span className="flex items-center gap-2 text-text-muted dark:text-text-muted">
                <CalendarDays className="h-4 w-4" />
                {post.publishedAt}
              </span>
              <span className="flex items-center gap-2 text-text-muted dark:text-text-muted">
                <Clock3 className="h-4 w-4" />
                {t("detail.readTime", { count: post.readTime })}
              </span>
            </div>

            <h1 className="mt-6 max-w-4xl text-3xl font-bold leading-tight sm:text-4xl lg:text-5xl">
              {post.title}
            </h1>
            <p className="mt-5 max-w-3xl text-lg leading-8 text-text-secondary dark:text-text-secondary">
              {post.excerpt}
            </p>
          </div>
        </header>

        <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8 lg:pt-10">
          <img
            src={post.heroImage}
            alt={post.heroAlt}
            className="aspect-[16/7] w-full rounded-lg object-cover shadow-lg"
          />
        </div>

        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <p className="border-l-4 border-brand-500 pl-5 text-lg font-semibold leading-8 text-text-secondary dark:text-text-secondary">
            {t("detail.intro")}
          </p>

          <div className="mt-12 space-y-14">
            {post.sections.map((section) => (
              <section key={section.heading}>
                <h2 className="text-2xl font-bold leading-tight text-text-primary dark:text-white sm:text-3xl">
                  {section.heading}
                </h2>

                <div className="mt-5 space-y-5">
                  {section.paragraphs.map((paragraph) => (
                    <p
                      key={paragraph}
                      className="text-base leading-8 text-text-secondary dark:text-text-secondary"
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>

                {section.bullets && (
                  <ul className="mt-6 space-y-3">
                    {section.bullets.map((bullet) => (
                      <li
                        key={bullet}
                        className="flex items-start gap-3 text-base leading-7 text-text-secondary dark:text-text-secondary"
                      >
                        <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-400" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {section.image && (
                  <figure className="mt-8">
                    <img
                      src={section.image}
                      alt={section.imageAlt ?? section.heading}
                      loading="lazy"
                      className="aspect-[16/9] w-full rounded-lg object-cover"
                    />
                    <figcaption className="mt-3 text-center text-sm text-text-muted dark:text-text-muted">
                      {section.imageAlt}
                    </figcaption>
                  </figure>
                )}
              </section>
            ))}
          </div>

          <div className="mt-14 border-y border-ui-border py-6 dark:border-ui-border">
            <p className="font-bold">{t("detail.ctaTitle")}</p>
            <p className="mt-2 text-sm leading-6 text-text-secondary dark:text-text-secondary">
              {t("detail.ctaDescription")}
            </p>
            <Link
              to="/vehicle"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700"
            >
              {t("detail.ctaButton")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </article>

      <section className="border-t border-ui-border bg-surface-base dark:border-ui-border dark:bg-surface-elevated/40">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-brand-400">
                {t("detail.relatedEyebrow")}
              </p>
              <h2 className="mt-2 text-2xl font-bold">{t("detail.relatedTitle")}</h2>
            </div>
            <Link
              to="/blog"
              className="hidden items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-800 dark:text-brand-300 sm:inline-flex"
            >
              {t("detail.viewAll")}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {relatedPosts.map((relatedPost) => (
              <Link
                key={relatedPost.slug}
                to={`/blog/${relatedPost.slug}`}
                className="group overflow-hidden rounded-lg border border-ui-border bg-surface-card shadow-sm transition hover:border-brand-300 hover:shadow-lg dark:border-ui-border dark:bg-surface-elevated dark:hover:border-brand-700"
              >
                <div className="aspect-[16/9] overflow-hidden">
                  <img
                    src={relatedPost.heroImage}
                    alt={relatedPost.heroAlt}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                </div>
                <div className="p-5">
                  <span className="text-xs font-bold text-brand-700 dark:text-brand-300">
                    {relatedPost.category}
                  </span>
                  <h3 className="mt-2 text-lg font-bold leading-snug transition-colors group-hover:text-brand-700 dark:group-hover:text-brand-300">
                    {relatedPost.title}
                  </h3>
                  <p className="mt-3 text-sm text-text-muted dark:text-text-muted">
                    {t("detail.readTime", { count: relatedPost.readTime })}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
