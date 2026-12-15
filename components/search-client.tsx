"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Family, SearchEntry } from "@/lib/types";

const familyDot: Record<Family, string> = {
  windows: "bg-sky-500",
  linux: "bg-emerald-500",
  office: "bg-orange-500",
};

const familyLabel: Record<Family, string> = {
  windows: "Windows",
  linux: "Linux",
  office: "Office",
};

const filters: { id: "all" | Family; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "windows", label: "Windows" },
  { id: "linux", label: "Linux" },
  { id: "office", label: "Office" },
];

const suggestions = ["Windows 11", "ubuntu", "office 2021", "rocky", "zh-cn", "LTSC"];

export function SearchClient({ entries }: { entries: SearchEntry[] }) {
  const params = useSearchParams();
  const initial = params.get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const [family, setFamily] = useState<"all" | Family>("all");

  useEffect(() => {
    setQuery(params.get("q") ?? "");
  }, [params]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (query.trim()) url.searchParams.set("q", query.trim());
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url.toString());
  }, [query]);

  const results = useMemo(() => {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const pool = entries.filter((e) => family === "all" || e.family === family);
    if (!tokens.length) {
      return pool.slice().sort((a, b) => {
        if (a.type !== b.type) return a.type === "release" ? -1 : 1;
        return Number(Boolean(b.badge)) - Number(Boolean(a.badge));
      });
    }
    return pool
      .map((entry) => {
        const haystack = `${entry.title} ${entry.subtitle} ${entry.keywords}`.toLowerCase();
        let score = 0;
        for (const t of tokens) {
          if (!haystack.includes(t)) return { entry, score: -1 };
          if (entry.title.toLowerCase().includes(t)) score += 3;
          if (entry.subtitle.toLowerCase().includes(t)) score += 1;
          if (entry.keywords.toLowerCase().includes(t)) score += 1;
        }
        if (entry.badge) score += 2;
        if (entry.type === "release") score += 2;
        return { entry, score };
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.entry);
  }, [entries, query, family]);

  return (
    <div>
      <div className="flex items-center gap-2 rounded-2xl border border-zinc-200/90 bg-white p-1.5 pl-4 shadow-[0_1px_2px_rgb(16_16_32/0.05),0_14px_40px_-28px_rgb(16_16_32/0.4)] transition-all focus-within:border-brand-400 focus-within:shadow-[0_0_0_4px_rgb(108_99_245/0.12)] dark:border-white/10 dark:bg-white/[0.05] dark:focus-within:border-brand-400/50">
        <Search className="size-4.5 shrink-0 text-zinc-400" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          placeholder="输入系统名、版本号、语言或文件名，例如 Win11 24H2"
          aria-label="搜索镜像"
          className="h-10 min-w-0 flex-1 bg-transparent text-[14px] text-zinc-800 placeholder:text-zinc-400 focus:outline-none dark:text-white dark:placeholder:text-zinc-500"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="清空"
            className="grid size-7 place-items-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-white/10"
          >
            <X className="size-3.5" />
          </button>
        ) : null}
        <span className="mr-1 hidden rounded-lg bg-brand-600 px-3 py-1.5 text-[12.5px] font-medium text-white sm:block">
          {results.length} 条
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFamily(f.id)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
              family === f.id
                ? "border-brand-500/40 bg-brand-600 text-white"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300",
            )}
          >
            {f.label}
          </button>
        ))}
        {!query ? (
          <>
            <span className="ml-2 hidden text-[11.5px] text-zinc-400 sm:inline">试试：</span>
            {suggestions.slice(0, 4).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setQuery(s)}
                className="hidden rounded-full border border-dashed border-zinc-300 px-2.5 py-1 text-[11.5px] text-zinc-500 hover:border-brand-300 hover:text-brand-600 sm:inline dark:border-white/15 dark:text-zinc-400"
              >
                {s}
              </button>
            ))}
          </>
        ) : null}
      </div>

      <div className="mt-6 grid gap-2.5">
        {results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-6 py-14 text-center dark:border-white/10 dark:bg-white/[0.03]">
            <p className="text-[15px] font-medium text-zinc-700 dark:text-zinc-200">
              没有找到「{query}」
            </p>
            <p className="mx-auto mt-2 max-w-sm text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">
              试试更短的词（例如只输入版本号 24H2），或者去掉语言、架构等限定条件。也可以直接按分类浏览。
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {filters.slice(1).map((f) => (
                <Link
                  key={f.id}
                  href={`/browse/${f.id}/`}
                  className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] text-zinc-600 hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
                >
                  浏览 {f.label}
                </Link>
              ))}
            </div>
          </div>
        ) : (
          results.map((entry) => (
            <Link
              key={entry.id}
              href={entry.href}
              className="card card-hover group flex items-center gap-4 p-4"
            >
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  familyDot[entry.family],
                )}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[14.5px] font-semibold text-zinc-900 dark:text-white">
                    {entry.title}
                  </span>
                  {entry.badge ? (
                    <span className="rounded-full bg-brand-50 px-2 py-px text-[10.5px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                      {entry.badge}
                    </span>
                  ) : null}
                  <span className="text-[10.5px] uppercase tracking-wider text-zinc-400">
                    {entry.type === "release" ? "镜像" : "产品"} · {familyLabel[entry.family]}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[12.5px] text-zinc-500 dark:text-zinc-400">
                  {entry.subtitle}
                </p>
              </div>
              <span className="hidden shrink-0 text-[11.5px] text-zinc-400 sm:block">
                {entry.meta}
              </span>
              <ArrowUpRight className="size-4 shrink-0 text-zinc-300 transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-zinc-600" />
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
