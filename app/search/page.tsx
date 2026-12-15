import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { buildSearchIndex, families, familyHref, getStats } from "@/lib/data";
import { SearchClient } from "@/components/search-client";
import { PageHero } from "@/components/page-hero";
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
    <>
      <PageHero
        lines={[{ text: "搜索镜像" }]}
        subtitle={
          <>
            覆盖 {stats.releases} 个版本、{stats.links} 条链接
            <br />
            输入系统名、版本号、语言或文件名，即时出结果
          </>
        }
      />

      <Suspense
        fallback={
          <div className="container-flow pt-10">
            <div className="mx-auto h-[54px] max-w-[520px] animate-pulse rounded-2xl border-2 border-amethyst-200 bg-amethyst-50" />
          </div>
        }
      >
        <SearchClient entries={entries} />
      </Suspense>

      <div className="container-flow pb-16">
        <p className="text-center text-[11.5px] text-ink-400">按分类浏览</p>
        <div className="mx-auto mt-3 flex max-w-[520px] flex-wrap items-center justify-center gap-2">
          {families.map((f) => (
            <Link
              key={f.id}
              href={familyHref(f.id)}
              className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
            >
              {f.name}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
