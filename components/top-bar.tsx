"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { localeHref, t, type Locale } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { IsoDisc, Wordmark } from "@/components/logo";
import { LanguageMenu } from "@/components/language-menu";

export function TopBar({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const items = [
    { href: localeHref(locale), label: dict.nav.home, path: "" },
    { href: localeHref(locale, "office"), label: "Office", path: "office" },
    { href: localeHref(locale, "changelog"), label: dict.nav.changelog, path: "changelog" },
    { href: localeHref(locale, "faq"), label: dict.nav.faq, path: "faq" },
  ];
  const isCurrent = (path: string) =>
    path ? pathname.startsWith(localeHref(locale, path)) : pathname === localeHref(locale);

  return (
    <nav className="topbar">
      <div className="topbar-inner">
        <Link href={localeHref(locale)} className="topbar-brand" aria-label={`${SITE.name} home`}>
          <IsoDisc className="size-6 text-white" />
          <Wordmark tone="light" className="text-xl" />
          <span className="brand-beta">BETA</span>
        </Link>

        <div className="topbar-nav" aria-label="Main navigation">
          {items.map((item) => (
            <Link key={item.path} href={item.href} data-active={isCurrent(item.path)}>
              {item.label}
            </Link>
          ))}
        </div>

        <div className="topbar-actions">
          <LanguageMenu locale={locale} />
          <button
            type="button"
            className="mobile-menu-btn md:hidden"
            aria-label={open ? dict.nav.close : dict.nav.menu}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="mobile-panel md:hidden">
          {items.map((item) => (
            <Link
              key={item.path}
              href={item.href}
              className="mobile-link"
              data-active={isCurrent(item.path)}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ) : null}
    </nav>
  );
}
