"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import type { Family, SearchEntry } from "@/lib/types";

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
    <div className="container-flow pb-20 pt-10">
      <div className="mx-auto max-w-[520px]">
        <form
          onSubmit={(event) => event.preventDefault()}
          className="flex items-center gap-2 rounded-2xl border-2 border-amethyst-500 bg-white px-4 py-3 shadow-[0_10px_30px_-20px_rgb(48_38_137/0.6)]"
        >
          <Search className="size-4 shrink-0 text-amethyst-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="系统名、版本、语言或文件名"
            aria-label="搜索镜像"
            className="min-w-0 flex-1 bg-transparent text-[14px] text-ink-900 outline-none placeholder:text-ink-400"
            autoFocus
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空"
              className="grid size-6 shrink-0 place-items-center rounded-full text-ink-400 transition-colors hover:text-amethyst-500"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </form>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFamily(item.id)}
              className={
                family === item.id
                  ? "rounded-full bg-amethyst-500 px-3.5 py-1.5 text-[12.5px] font-medium text-white"
                  : "rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
              }
            >
              {item.label}
            </button>
          ))}
        </div>

        {!query.trim() ? (
          <div className="mt-6 text-center">
            <p className="text-[11.5px] text-ink-400">常用搜索</p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {suggestions.map((word) => (
                <button
                  key={word}
                  type="button"
                  onClick={() => setQuery(word)}
                  className="rounded-full bg-amethyst-50 px-3 py-1 text-[12px] text-amethyst-600 transition-colors hover:bg-amethyst-100"
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-6 text-center text-[11.5px] text-ink-400">
            {results.length ? `找到 ${results.length} 个结果` : "没有匹配的版本，换个关键词试试"}
          </p>
        )}

        <div className="mt-4 space-y-2.5">
          {(query.trim() ? results.slice(0, 60) : results.slice(0, 8)).map((entry) => (
            <Link key={entry.id} href={entry.href} className="option-pill items-start">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amethyst-400" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-medium">{entry.title}</span>
                  {entry.badge ? <span className="badge-latest">{entry.badge}</span> : null}
                  <span className="text-[10.5px] text-ink-400">
                    {entry.type === "release" ? "镜像" : "产品"} · {familyLabel[entry.family]}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-[11.5px] text-ink-400">
                  {entry.subtitle}
                </span>
              </span>
              <span className="shrink-0 text-[11.5px] text-ink-400">{entry.meta}</span>
              <ChevronRight className="mt-0.5 size-4 shrink-0 text-amethyst-300" />
            </Link>
          ))}
        </div>

        {!query.trim() && results.length > 8 ? (
          <p className="mt-4 text-center text-[11.5px] text-ink-400">
            仅显示前 8 个，输入关键词可查看全部 {results.length} 个
          </p>
        ) : null}
      </div>
    </div>
  );
}
