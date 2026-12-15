import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { buildSearchIndex, families, familyHref, getStats } from "@/lib/data";
import { SearchClient } from "@/components/search-client";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "搜索镜像",
  description: `在 ${SITE.name} 中搜索 Windows、Linux、Office 镜像，支持按系统名、版本号、语言、文件名与哈希检索。`,
  alternates: { canonical: "/search/" },
  robots: { index: true, follow: true },
};

export default function SearchPage() {
  const entries = buildSearchIndex();
  const stats = getStats();

  return (
    <div className="container-page max-w-4xl pt-14">
      <div className="text-center">
        <h1 className="text-[26px] font-semibold tracking-tight text-zinc-900 dark:text-white">
          搜索镜像
        </h1>
        <p className="mt-2 text-[13px] text-zinc-500 dark:text-zinc-400">
          覆盖 {stats.releases} 个版本、{stats.links} 条链接，输入即搜，不需要等待
        </p>
      </div>

      <div className="mt-8">
        <Suspense
          fallback={
            <div className="h-[52px] animate-pulse rounded-2xl border border-zinc-200/90 bg-white dark:border-white/10 dark:bg-white/[0.05]" />
          }
        >
          <SearchClient entries={entries} />
        </Suspense>
      </div>

      <div className="mt-14 rounded-2xl border border-zinc-200/80 bg-white/70 p-6 dark:border-white/10 dark:bg-white/[0.03]">
        <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">按分类浏览</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {families.map((f) => (
            <Link
              key={f.id}
              href={familyHref(f.id)}
              className="group flex items-center justify-between rounded-xl border border-zinc-200/80 bg-white px-4 py-3 transition-colors hover:border-brand-300 dark:border-white/10 dark:bg-white/[0.04]"
            >
              <div>
                <div className="text-[13.5px] font-medium text-zinc-800 dark:text-zinc-100">
                  {f.name}
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-400">{f.zh}</div>
              </div>
              <ArrowRight className="size-4 text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:text-brand-500" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
