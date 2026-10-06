import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import heroUrl from "@/assets/auth-hero-movevn.png";
import moveVnLogo from "../../../../Logo/movevn_wordmark.svg";

type AuthLayoutProps = {
  children: ReactNode;
  description: string;
  title: string;
};

export default function AuthLayout({ children, description, title }: AuthLayoutProps) {
  const [descriptionBeforeBrand, descriptionAfterBrand] = description.split("MoveVN");

  return (
    <div className="relative isolate min-h-screen overflow-x-hidden bg-app-violet-25 lg:grid lg:h-screen lg:min-h-0 lg:place-items-center lg:overflow-hidden lg:bg-app-violet-75 lg:p-5">
      <div className="absolute inset-0 -z-20 bg-[linear-gradient(145deg,#ffffff_0%,#fff7fc_30%,#f6eeff_70%,#eedfff_100%)] lg:hidden" />
      <div className="absolute inset-0 -z-10 overflow-hidden lg:hidden">
        <div className="absolute -left-16 top-10 h-64 w-64 rounded-full bg-app-blush/20 blur-[80px]" />
        <div className="absolute -right-20 top-60 h-80 w-80 rounded-full bg-app-lavender/25 blur-[90px]" />
      </div>
      <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full opacity-60 lg:hidden" xmlns="http://www.w3.org/2000/svg">
        <path d="M-20,180 C80,120 180,260 280,160 T450,220" fill="none" stroke="#6b19ff" strokeWidth="2.5" strokeDasharray="6,6" opacity="0.18" />
        <path d="M-40,480 C100,420 220,540 320,440 T500,480" fill="none" stroke="#ffb6db" strokeWidth="2.5" strokeDasharray="6,6" opacity="0.22" />
        <g fill="#6b19ff" opacity="0.07">
          <path d="M340,80 C335,80 330,83 328,87 C325,85 320,86 318,90 C313,90 310,94 310,98 C310,103 314,107 319,107 L341,107 C346,107 350,103 350,98 C350,94 347,90 342,90 C342,85 337,80 332,80 Z" />
          <path d="M60,320 C56,320 52,323 50,327 C47,325 43,326 41,330 C37,330 34,334 34,338 C34,343 38,347 43,347 L65,347 C69,347 73,343 73,338 C73,334 70,330 66,330 C66,325 62,320 58,320 Z" />
        </g>
        <g fill="#6b19ff" opacity="0.25">
          <circle cx="130" cy="180" r="4" />
          <circle cx="130" cy="180" r="8" fill="none" stroke="#6b19ff" strokeWidth="1" />
          <circle cx="310" cy="190" r="4" />
          <circle cx="310" cy="190" r="8" fill="none" stroke="#6b19ff" strokeWidth="1" />
        </g>
      </svg>
      <div className="absolute inset-0 -z-10 opacity-[0.06] [background-image:linear-gradient(rgba(107,25,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(107,25,255,0.06)_1px,transparent_1px)] [background-size:32px_32px] lg:hidden" />

      <div className="absolute inset-0 hidden bg-[radial-gradient(circle_at_14%_12%,rgba(147,59,255,0.18),transparent_30%),radial-gradient(circle_at_82%_22%,rgba(91,0,255,0.14),transparent_28%),linear-gradient(135deg,#fff_0%,#f7f1ff_48%,#eee5ff_100%)] lg:block" />
      <div className="absolute inset-0 hidden opacity-[0.18] [background-image:linear-gradient(rgba(67,21,130,0.18)_1px,transparent_1px),linear-gradient(90deg,rgba(67,21,130,0.18)_1px,transparent_1px)] [background-size:32px_32px] lg:block" />

      <div className="relative flex min-h-screen flex-col lg:grid lg:h-[min(720px,calc(100vh-2rem))] lg:min-h-0 lg:w-full lg:max-w-5xl lg:grid-cols-[0.45fr_0.55fr] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-white/80 lg:bg-white/82 lg:shadow-2xl lg:shadow-brand-950/16 lg:backdrop-blur-xl">
        <section className="flex flex-1 flex-col px-6 pb-8 pt-12 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:order-1 lg:min-h-0 lg:overflow-y-auto lg:bg-white/70 lg:px-12 lg:py-7">
          <div className="w-full lg:mx-auto lg:max-w-md">
            <Link to="/" className="mb-12 flex flex-col items-center text-center lg:mb-8 lg:inline-flex lg:items-start">
              <img alt="MoveVN" className="h-9 w-auto object-contain" src={moveVnLogo} />
            </Link>

            <div className="mb-8 lg:mb-6">
              <h1 className="text-3xl font-extrabold tracking-tight text-app-ink lg:text-4xl">{title}</h1>
              <p className="mt-2 text-sm font-medium text-slate-500 lg:mt-3 lg:text-base">
                {descriptionAfterBrand === undefined ? description : (
                  <>
                    {descriptionBeforeBrand}
                    <span className="font-bold text-app-purple lg:font-medium lg:text-slate-500">MoveVN</span>
                    {descriptionAfterBrand}
                  </>
                )}
              </p>
            </div>

            {children}
          </div>
        </section>

        <section aria-hidden="true" className="relative hidden min-h-0 overflow-hidden bg-app-purple lg:order-2 lg:block">
          <img alt="" className="h-full w-full object-cover object-center" draggable={false} src={heroUrl} />
        </section>
      </div>
    </div>
  );
}
