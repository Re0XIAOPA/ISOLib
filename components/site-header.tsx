"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { families, familyHref } from "@/lib/data";
import { SITE } from "@/lib/site";
import { Logo, Wordmark } from "./logo";
import { ThemeToggle } from "./theme-toggle";

const dotColor: Record<string, string> = {
  windows: "bg-sky-500",
  linux: "bg-emerald-500",
  office: "bg-orange-500",
};

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl backdrop-saturate-150 dark:border-white/[0.07] dark:bg-[#0a0a10]/80">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label={`${SITE.name} 首页`}>
          <Logo />
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="主导航">
          {families.map((f) => (
            <Link
              key={f.id}
              href={familyHref(f.id)}
              className="group flex items-center gap-2 rounded-lg px-3 py-2 text-[13.5px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
            >
              <span className={cn("size-1.5 rounded-full", dotColor[f.id])} />
              {f.name}
            </Link>
          ))}
          <Link
            href="/wizard/"
            className="rounded-lg px-2.5 py-2 text-[13.5px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            挑选
          </Link>
          <span className="mx-1 h-5 w-px bg-zinc-200 dark:bg-white/10" />
          <Link
            href="/status/"
            className="rounded-lg px-3 py-2 text-[13.5px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            巡检状态
          </Link>
          <Link
            href="/about/"
            className="hidden rounded-lg px-3 py-2 text-[13.5px] font-medium text-zinc-600 transition-colors hover:bg-zinc-100/80 hover:text-zinc-900 lg:flex dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-white"
          >
            关于
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/search/"
            className="hidden items-center gap-2 rounded-xl border border-zinc-200/90 bg-white/70 px-3 py-2 text-[13px] text-zinc-500 transition-colors hover:border-brand-300 hover:text-brand-600 sm:flex dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400 dark:hover:border-brand-400/40 dark:hover:text-brand-300"
          >
            <Search className="size-3.5" />
            搜索镜像
          </Link>
          <Link
            href="/search/"
            aria-label="搜索镜像"
            className="grid size-9 place-items-center rounded-xl border border-zinc-200/90 bg-white/70 text-zinc-500 sm:hidden dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400"
          >
            <Search className="size-4" />
          </Link>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "关闭菜单" : "打开菜单"}
            aria-expanded={open}
            className="grid size-9 place-items-center rounded-xl border border-zinc-200/90 bg-white/70 text-zinc-500 md:hidden dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400"
          >
            {open ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-zinc-200/70 bg-white/95 px-5 pb-5 pt-3 md:hidden dark:border-white/10 dark:bg-[#0a0a10]/95">
          <div className="grid gap-1">
            {families.map((f) => (
              <Link
                key={f.id}
                href={familyHref(f.id)}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
              >
                <span className="flex items-center gap-2">
                  <span className={cn("size-1.5 rounded-full", dotColor[f.id])} />
                  {f.name}
                </span>
                <span className="text-[11px] text-zinc-400">{f.zh}</span>
              </Link>
            ))}
            <Link
              href="/wizard/"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
            >
              分步挑选
            </Link>
            <Link
              href="/status/"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
            >
              巡检状态
            </Link>
            <Link
              href="/about/"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]"
            >
              关于本站
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
