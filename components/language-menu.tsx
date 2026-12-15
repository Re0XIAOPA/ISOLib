"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { localeHref, type Locale } from "@/lib/i18n";

function FlagCN() {
  return (
    <svg viewBox="0 0 24 16" className="size-[1.15rem] shrink-0" aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#de2910" />
      <path
        d="M6 3.2l.55 1.5 1.6.05-1.25 1 .45 1.55-1.35-.9-1.35.9.45-1.55-1.25-1 1.6-.05z"
        fill="#ffde00"
      />
    </svg>
  );
}

function FlagUS() {
  return (
    <svg viewBox="0 0 24 16" className="size-[1.15rem] shrink-0" aria-hidden="true">
      <rect width="24" height="16" rx="2" fill="#fff" />
      {[0, 2.28, 4.57, 6.86, 9.14, 11.43, 13.71].map((y) => (
        <rect key={y} y={y} width="24" height="1.14" fill="#d32f3f" />
      ))}
      <rect width="10" height="8.57" fill="#24356e" />
      <circle cx="2.4" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="5" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="7.6" cy="2.2" r="0.55" fill="#fff" />
      <circle cx="3.7" cy="4.2" r="0.55" fill="#fff" />
      <circle cx="6.3" cy="4.2" r="0.55" fill="#fff" />
      <circle cx="2.4" cy="6.3" r="0.55" fill="#fff" />
      <circle cx="5" cy="6.3" r="0.55" fill="#fff" />
      <circle cx="7.6" cy="6.3" r="0.55" fill="#fff" />
    </svg>
  );
}

const options: { id: Locale; label: string; short: string; flag: React.ReactNode }[] = [
  { id: "cn", label: "简体中文", short: "中文", flag: <FlagCN /> },
  { id: "en", label: "English", short: "EN", flag: <FlagUS /> },
];

export function LanguageMenu({ locale, tail }: { locale: Locale; tail: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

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

  const current = options.find((item) => item.id === locale) ?? options[0];

  return (
    <div className="lang-menu" ref={root}>
      <button
        type="button"
        className="lang-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {current.flag}
        <span>{current.short}</span>
        <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open ? (
        <div className="lang-pop" role="menu">
          {options.map((item) => (
            <Link
              key={item.id}
              href={localeHref(item.id, tail)}
              role="menuitem"
              className="lang-option"
              data-current={item.id === locale}
              onClick={() => setOpen(false)}
            >
              {item.flag}
              <span className="flex-1">{item.label}</span>
              {item.id === locale ? <Check className="size-4 text-amethyst-500" /> : null}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
