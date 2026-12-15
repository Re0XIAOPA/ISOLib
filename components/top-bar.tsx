"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Activity, ChevronRight, ListFilter, Menu, ShieldAlert, X } from "lucide-react";
import { LOCALES, htmlLang, localeHref, t, type Locale } from "@/lib/i18n";
import { IsoDisc, Wordmark } from "./logo";
import { LanguageMenu } from "./language-menu";

export function TopBar({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const pathname = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement | null>(null);

  // 语言切换时保留当前层级路径
  const segments = pathname.split("/").filter(Boolean);
  const tail = segments.length > 1 ? segments.slice(1).join("/") : "";

  const nav = [
    { href: localeHref(locale), label: dict.nav.home },
    { href: localeHref(locale, "changelog"), label: dict.nav.changelog },
    { href: localeHref(locale, "faq"), label: dict.nav.faq },
  ];

  const secondary = [
    { href: localeHref(locale, "about"), label: dict.footer.license, icon: ShieldAlert },
    { href: localeHref(locale, "status"), label: dict.footer.bugs, icon: Activity },
    { href: localeHref(locale, "status/all"), label: dict.footer.allLinks, icon: ListFilter },
  ];

  const isActive = (href: string) =>
    pathname === href || (href !== localeHref(locale) && pathname.startsWith(href));

  // 换页、按 Esc、点空白处都收起面板，不会像全屏弹窗那样挡住内容
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className="topbar" ref={root}>
      <div className="container-page">
        <div className="topbar-inner">
          <Link
            href={localeHref(locale)}
            className="flex items-center gap-2.5"
            aria-label={`${dict.nav.home} · ${htmlLang[locale]}`}
          >
            <IsoDisc className="size-7 text-iris" />
            <Wordmark />
          </Link>

          <nav className="topbar-nav" aria-label="Main">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} data-active={isActive(item.href)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            <LanguageMenu locale={locale} tail={tail} />
            <button
              type="button"
              className="mobile-menu-btn"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? dict.nav.close : dict.nav.menu}
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
      </div>

      {open ? (
        <div className="mobile-panel" id="mobile-menu">
          <nav aria-label="Main">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="mobile-link"
                data-active={isActive(item.href)}
                onClick={() => setOpen(false)}
              >
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="size-4 text-ink-300" />
              </Link>
            ))}
          </nav>
          <div className="mobile-panel-sep" />
          <nav aria-label="Secondary">
            {secondary.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="mobile-link"
                data-active={isActive(item.href)}
                onClick={() => setOpen(false)}
              >
                <item.icon className="size-4 text-ink-400" />
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="size-4 text-ink-300" />
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}

export function localeList() {
  return LOCALES;
}
