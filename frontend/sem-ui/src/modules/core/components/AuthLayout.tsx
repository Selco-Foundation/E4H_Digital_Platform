import { getConfigString, translateOr, useLoginBannerImages, useTranslate } from "@/shared";
import { LanguageSwitcher } from "@/ui";
import type { ReactNode } from "react";
import { LoginCarousel } from "./LoginCarousel";

interface AuthLayoutProps {
  readonly title: string;
  readonly subtitle: ReactNode;
  readonly children: ReactNode;
  /** Pinned to the bottom of the form panel (e.g. the login page's toll-free help). */
  readonly footer?: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const bannerImages = useLoginBannerImages();
  const logoUrl = getConfigString("LOGO_COLORED");
  const { t } = useTranslate();
  const logoAlt = translateOr(t, "CORE_LOGO_ALT", "Sem Logo");

  return (
    <div className="font-poppins flex min-h-screen bg-card">
      <div className="relative flex min-h-screen w-full flex-col items-center px-6 py-10 lg:w-1/2 lg:min-w-[480px] lg:justify-center lg:px-8 lg:py-20">
        <div className="absolute inset-x-8 top-8 hidden items-center justify-between lg:flex">
          <img
            src={logoUrl}
            alt={logoAlt}
            className="h-10 w-auto object-contain"
          />
          <LanguageSwitcher split />
        </div>

        <div className="absolute top-5 right-6 lg:hidden">
          <LanguageSwitcher split />
        </div>

        <div className="mt-37.5 flex w-full max-w-[360px] flex-col gap-4 lg:mt-0">
          <img
            src={logoUrl}
            alt={logoAlt}
            className="mx-auto mb-4 h-9 w-auto object-contain lg:hidden"
          />

          <div className="flex flex-col gap-1 text-center lg:text-left">
            <h1 className="text-h6 text-foreground lg:text-h5">
              {title}
            </h1>
            <p className="text-body-9 text-muted-foreground">{subtitle}</p>
          </div>

          {children}
        </div>

        {footer ? (
          <div className="mt-auto pt-10 text-center lg:absolute lg:inset-x-8 lg:bottom-8 lg:mt-0 lg:pt-0">
            {footer}
          </div>
        ) : null}
      </div>

      <div className="hidden py-6 pr-6 lg:block lg:w-1/2 lg:min-w-[480px]">
        <LoginCarousel slides={bannerImages} />
      </div>
    </div>
  );
}
