"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { families, familyHref } from "@/lib/data";
import { SITE } from "@/lib/site";
import { Logo, Wordmark } from "./logo";

const navLinks = [
  ...families.map((f) => ({ href: familyHref(f.id), label: f.name })),
  { href: "/search/", label: "搜索镜像" },
  { href: "/status/", label: "巡检状态" },
  { href: "/about/", label: "关于本站" },
];

export function SiteTopBar() {
  const [open, setOpen] = useState(false);

  return (
    <div className="absolute inset-x-0 top-0 z-30">
      <div className="container-wide flex h-[68px] items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${SITE.name} 首页`}>
          <Logo tone="light" />
          <Wordmark tone="light" />
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/search/"
            className="hidden items-center gap-1.5 rounded-lg bg-white/15 px-3 py-2 text-[12.5px] font-medium text-white/90 transition-colors hover:bg-white/25 sm:inline-flex"
          >
            <Search className="size-3.5" />
            搜索镜像
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "关闭菜单" : "打开菜单"}
            aria-expanded={open}
            className="grid size-9 place-items-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="container-wide pb-4">
          <div className="rounded-2xl border border-white/20 bg-amethyst-600/95 p-2 shadow-xl backdrop-blur">
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block rounded-xl px-4 py-2.5 text-[13.5px] font-medium text-white/90 transition-colors hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
