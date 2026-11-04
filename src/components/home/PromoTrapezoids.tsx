import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Button from "@/components/common/Button";

/**
 * Shared pair of interlocking trapezoid promo cards (owner + support).
 * Full-bleed strip: breaks out of the parent content column.
 * Requires no props; images live in `public/images/`.
 */
export default function PromoTrapezoids() {
  const { t } = useTranslation("promo");
  return (
    <div className="relative left-1/2 mb-16 mt-24 w-screen max-w-none -translate-x-1/2 px-4 sm:px-8">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-6 bg-transparent sm:flex-row sm:items-start sm:justify-center">
        {/* LEFT: forward trapezoid */}
        <div
          className="flex min-h-[520px] flex-1 flex-col justify-end bg-transparent p-8 text-left sm:p-10 [clip-path:polygon(0_0,92%_0,100%_100%,0_100%)] sm:[clip-path:polygon(0_0,85%_0,100%_100%,0_100%)]"
          style={{
            background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.85) 100%), url('/images/faq-promo-owner.jpg') center/cover",
          }}
        >
          <h3 className="mb-2 text-2xl font-bold text-white sm:text-4xl">{t("trapezoids.ownerTitle")}</h3>
          <p className="mb-6 max-w-[80%] text-base text-slate-200">
            {t("trapezoids.ownerDescription")}
          </p>
          <div>
            <Link to="/for-owners">
              <Button>{t("trapezoids.ownerCta")}</Button>
            </Link>
          </div>
        </div>

        {/* RIGHT: reverse trapezoid, offset down */}
        <div
          className="mt-0 flex min-h-[520px] flex-1 flex-col justify-end bg-transparent p-8 text-right sm:mt-16 sm:p-10 [clip-path:polygon(8%_0,100%_0,100%_100%,0_100%)] sm:[clip-path:polygon(0_0,100%_0,100%_100%,15%_100%)]"
          style={{
            background: "linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0.85) 100%), url('/images/faq-promo-support.png') center/cover",
          }}
        >
          <h3 className="mb-2 text-2xl font-bold text-white sm:text-4xl">{t("trapezoids.supportTitle")}</h3>
          <p className="mb-6 ml-auto max-w-[80%] text-base text-slate-200">
            {t("trapezoids.supportDescription")}
          </p>
          <div className="flex justify-end">
            <a href="mailto:support@movevn.com">
              <Button>{t("trapezoids.supportCta")}</Button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
