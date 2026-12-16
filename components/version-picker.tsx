"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type VersionOption = {
  id: string;
  language: string;
  languageName: string;
  arch: string;
  edition: string;
  href: string;
};

type Dim = "language" | "arch" | "edition";

const DIMS: Dim[] = ["language", "arch", "edition"];

/**
 * 产品页的逐级选择：先语言、再架构、最后版本类型。
 * 平铺列表会把“简体中文”重复十几遍，这里每一层只出现一次取值，选完给一个入口。
 */
export function VersionPicker({
  options,
  labels,
  goText,
}: {
  options: VersionOption[];
  labels: Record<Dim, string>;
  goText: string;
}) {
  const [picks, setPicks] = useState<Partial<Record<Dim, string>>>({});

  const uniq = (list: string[]) => Array.from(new Set(list));

  const resolved: Record<string, string> = {};
  const rows: { key: Dim; label: string; values: { value: string; text: string; count: number }[] }[] = [];

  for (const key of DIMS) {
    const pool = options.filter((option) =>
      DIMS.every((dim) => dim === key || !resolved[dim] || option[dim] === resolved[dim]),
    );
    const values = uniq(pool.map((option) => option[key]));
    const picked = picks[key];
    const current = picked && values.includes(picked) ? picked : (values[0] ?? "");
    resolved[key] = current;
    if (values.length > 1) {
      rows.push({
        key,
        label: labels[key],
        values: values.map((value) => ({
          value,
          text:
            key === "language"
              ? (pool.find((option) => option.language === value)?.languageName ?? value)
              : value,
          count: pool.filter((option) => option[key] === value).length,
        })),
      });
    }
  }

  const chosen = options.find((option) => DIMS.every((dim) => option[dim] === resolved[dim]));
  const summary = [
    chosen?.languageName ?? resolved.language,
    resolved.arch,
    resolved.edition,
  ].filter(Boolean);

  return (
    <div className="ver-pick">
      {rows.map((row) => (
        <div className="ver-pick-row" key={row.key}>
          <span className="ver-pick-label">{row.label}</span>
          <div className="ver-pick-opts">
            {row.values.map((value) => (
              <button
                key={value.value}
                type="button"
                className="ver-pick-opt"
                data-on={resolved[row.key] === value.value || undefined}
                aria-pressed={resolved[row.key] === value.value}
                onClick={() => setPicks((prev) => ({ ...prev, [row.key]: value.value }))}
              >
                {value.text}
                {row.values.length > 1 ? <span className="ver-pick-count">{value.count}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ))}

      {chosen ? (
        <Link href={chosen.href} className="ver-pick-go">
          <span className="min-w-0 truncate">{summary.join(" · ")}</span>
          <span className="ver-pick-go-tag">
            {goText}
            <ChevronRight className="size-3.5" />
          </span>
        </Link>
      ) : null}
    </div>
  );
}
