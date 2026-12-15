"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChevronRight, Search, X } from "lucide-react";
import type { SearchEntry } from "@/lib/types";
import { familyText, isLocale, t, type Locale } from "@/lib/i18n";

export function SearchClient({ entries, locale }: { entries: SearchEntry[]; locale: string }) {
  const l: Locale = isLocale(locale) ? locale : "cn";
  const dict = t(l);
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<"all" | SearchEntry["family"]>("all");

  const filters = [
    { id: "all" as const, label: dict.search.all },
    { id: "windows" as const, label: familyText[l].windows.label },
    { id: "linux" as const, label: familyText[l].linux.label },
    { id: "office" as const, label: familyText[l].office.label },
  ];

  const suggestions = l === "cn"
    ? ["Windows 11", "ubuntu", "office 2021", "rocky", "zh-cn", "LTSC"]
    : ["Windows 11", "ubuntu", "office 2021", "rocky", "en-US", "LTSC"];

  const results = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries
      .filter((entry) => family === "all" || entry.family === family)
      .map((entry) => {
        if (!words.length) return { entry, score: 0 };
        const haystack = `${entry.title} ${entry.subtitle} ${entry.keywords}`.toLowerCase();
        let score = 0;
        for (const word of words) {
          if (!haystack.includes(word)) return { entry, score: -1 };
          if (entry.title.toLowerCase().includes(word)) score += 3;
          if (entry.subtitle.toLowerCase().includes(word)) score += 1;
          if (entry.keywords.toLowerCase().includes(word)) score += 1;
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
    <div className="container-flow px-0 pb-16 pt-6">
      <form
        onSubmit={(event) => event.preventDefault()}
        className="flex h-[3.25rem] items-center gap-2.5 rounded-xl border-[1.5px] border-[#c7c3ff] bg-white px-4 transition-colors focus-within:border-amethyst-500"
      >
        <Search className="size-4 shrink-0 text-amethyst-500" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={dict.search.placeholder}
          aria-label={dict.search.title}
          className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-ink-900 outline-none placeholder:text-ink-400"
          autoFocus
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="clear"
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
                ? "rounded-full bg-amethyst-500 px-4 py-1.5 text-[0.875rem] font-medium text-white"
                : "rounded-full border-[1.5px] border-[#c7c3ff] px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {!query.trim() ? (
        <div className="mt-6 text-center">
          <p className="text-[0.8125rem] text-ink-400">{dict.search.common}</p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            {suggestions.map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => setQuery(word)}
                className="rounded-full bg-amethyst-50 px-3.5 py-1.5 text-[0.8125rem] text-amethyst-600 transition-colors hover:bg-amethyst-100"
              >
                {word}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-6 text-center text-[0.8125rem] text-ink-400">
          {results.length ? dict.search.found(results.length) : dict.search.none}
        </p>
      )}

      <div className="mt-4 space-y-2.5">
        {(query.trim() ? results.slice(0, 60) : results.slice(0, 8)).map((entry) => (
          <Link key={entry.id} href={entry.href} className="option-pill">
            <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-amethyst-400" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{entry.title}</span>
                {entry.badge ? <span className="badge-latest">{entry.badge}</span> : null}
                <span className="text-[11px] text-ink-400">
                  {entry.type === "release" ? dict.search.kindRelease : dict.search.kindProduct} ·{" "}
                  {familyText[l][entry.family].label}
                </span>
              </span>
              <span className="mt-0.5 block truncate text-[0.8125rem] text-[#9aa0b4]">
                {entry.subtitle}
              </span>
            </span>
            <span className="shrink-0 text-[0.8125rem] text-ink-400">{entry.meta}</span>
            <ChevronRight className="size-4 shrink-0 text-amethyst-300" />
          </Link>
        ))}
      </div>

      {!query.trim() && results.length > 8 ? (
        <p className="mt-4 text-center text-[0.8125rem] text-ink-400">
          {dict.search.truncated(results.length)}
        </p>
      ) : null}

      <p className="mt-12 text-center text-[0.8125rem] text-ink-400">{dict.search.browse}</p>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {(["windows", "linux", "office"] as const).map((id) => (
          <Link
            key={id}
            href={`/${l}/browse/${id}/`}
            className="rounded-full border-[1.5px] border-[#c7c3ff] px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
          >
            {familyText[l][id].label}
          </Link>
        ))}
      </div>
    </div>
  );
}
