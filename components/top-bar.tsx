"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download } from "lucide-react";
import { LOCALES, htmlLang, localeHref, otherLocale, t, type Locale } from "@/lib/i18n";
import { Wordmark } from "./logo";

export function TopBar({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const pathname = usePathname() ?? "";
  const other = otherLocale(locale);

  // /en/product/ubuntu/ → /cn/product/ubuntu/
  const segments = pathname.split("/").filter(Boolean);
  const tail = segments.length > 1 ? segments.slice(1).join("/") : "";
  const switchHref = !tail && other === "cn" ? "/" : `/${other}/${tail ? `${tail}/` : ""}`;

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
            <Download className="size-5 text-amethyst-500" strokeWidth={2} />
            <Wordmark />
          </Link>

          <nav className="topbar-nav" aria-label="Main">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} data-active={isActive(item.href)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link href={switchHref} className="lang-pill" aria-label={dict.langButton}>
              {dict.langSwitch}
            </Link>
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
