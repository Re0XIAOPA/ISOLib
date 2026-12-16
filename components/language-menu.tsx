"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n";

const languages: Record<Locale, { label: string; flag: string }> = {
  cn: { label: "简体中文", flag: "🇨🇳" },
  en: { label: "English", flag: "🇺🇸" },
};

export function LanguageMenu({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const current = languages[locale];

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const switchHref = (target: Locale) => {
    if (target === locale) return pathname;
    if (target === "en") return pathname === "/" ? "/en" : `/en${pathname}`;
    return pathname.replace(/^\/en(?=\/|$)/, "") || "/";
  };

  return (
    <div className="lang-menu" ref={root}>
      <button
        type="button"
        className="lang-trigger"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">{current.flag}</span>
        <span>{current.label}</span>
      </button>
      {open ? (
        <ul className="lang-pop">
          {(Object.keys(languages) as Locale[]).map((key) => (
            <li key={key}>
              <Link
                href={switchHref(key)}
                className="lang-option"
                data-current={key === locale}
                onClick={() => setOpen(false)}
              >
                <span aria-hidden="true">{languages[key].flag}</span>
                <span>{languages[key].label}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
