"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LOCALES, htmlLang, localeHref, t, type Locale } from "@/lib/i18n";
import { IsoDisc, Wordmark } from "./logo";
import { LanguageMenu } from "./language-menu";

export function TopBar({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const pathname = usePathname() ?? "";

  // /en/product/ubuntu/ → product/ubuntu，语言切换时保留当前页面
  const segments = pathname.split("/").filter(Boolean);
  const tail = segments.length > 1 ? segments.slice(1).join("/") : "";

  const nav = [
    { href: localeHref(locale), label: dict.nav.home },
    { href: localeHref(locale, "changelog/"), label: dict.nav.changelog },
    { href: localeHref(locale, "faq/"), label: dict.nav.faq },
  ];

  const isActive = (href: string) =>
    pathname === href || (href !== localeHref(locale) && pathname.startsWith(href));

  return (
    <header className="topbar">
      <div className="container-page">
        <div className="topbar-inner">
          <Link
            href={localeHref(locale)}
            className="flex items-center gap-2.5"
            aria-label={`${dict.nav.home} · ${htmlLang[locale]}`}
          >
            <IsoDisc className="size-6 text-white" />
            <Wordmark tone="light" />
          </Link>

          <nav className="topbar-nav" aria-label="Main">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} data-active={isActive(item.href)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <LanguageMenu locale={locale} tail={tail} />
          </div>
        </div>
      </div>

      <nav className="topbar-nav-mobile md:hidden" aria-label="Main">
        {nav.map((item) => (
          <Link key={item.href} href={item.href} data-active={isActive(item.href)}>
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function localeList() {
  return LOCALES;
}
