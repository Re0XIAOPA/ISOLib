import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronRight, FileText, Terminal } from "lucide-react";
import {
  families,
  familyMeta,
  familyHref,
  getProductsByFamily,
  getProductReleases,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import type { Family } from "@/lib/types";
import { ReleaseRow } from "@/components/release-card";
import { ProductMark } from "@/components/product-mark";
import { Badge } from "@/components/ui/badge";
import { WindowsMark } from "@/components/logo";
import { absoluteUrl } from "@/lib/utils";

export function generateStaticParams() {
  return families.map((f) => ({ family: f.id }));
}

function parseFamily(value: string): Family | null {
  return families.some((f) => f.id === value) ? (value as Family) : null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ family: string }>;
}): Promise<Metadata> {
  const { family: raw } = await params;
  const family = parseFamily(raw);
  if (!family) return {};
  const meta = familyMeta(family);
  const count = getProductsByFamily(family).reduce(
    (n, p) => n + getProductReleases(p.slug).length,
    0,
  );
  return {
    title: `${meta.name} 镜像下载 · ${count} 个版本`,
    description: `${meta.desc} 全部版本均提供 SHA-256 校验码与多网盘下载来源。${SITE.name} 只做索引，不托管镜像文件。`,
    alternates: { canonical: familyHref(family) },
    openGraph: {
      title: `${meta.name} 镜像下载 · ${SITE.name}`,
      description: meta.desc,
      url: absoluteUrl(familyHref(family)),
    },
  };
}

export default async function FamilyPage({ params }: { params: Promise<{ family: string }> }) {
  const { family: raw } = await params;
  const family = parseFamily(raw);
  if (!family) notFound();

  const meta = familyMeta(family);
  const items = getProductsByFamily(family);
  const totalVersions = items.reduce((n, p) => n + getProductReleases(p.slug).length, 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${meta.name} 镜像`,
    url: absoluteUrl(familyHref(family)),
    description: meta.desc,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: items.map((p, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: p.name,
        url: absoluteUrl(`/product/${p.slug}/`),
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="container-page pt-8">
        <nav className="flex items-center gap-1.5 text-[12px] text-zinc-400 dark:text-zinc-500" aria-label="面包屑">
          <Link href="/" className="transition-colors hover:text-brand-600 dark:hover:text-brand-300">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-zinc-600 dark:text-zinc-300">{meta.name}</span>
        </nav>
      </div>

      {/* header */}
      <section className="container-page pt-6">
        <div className="relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-white p-7 sm:p-9 dark:border-white/10 dark:bg-white/[0.035]">
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
            <span
              className={`grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-[0_14px_32px_-18px_rgb(16_16_40/0.9)] ${meta.gradient}`}
            >
              {family === "windows" ? (
                <WindowsMark className="size-7" />
              ) : family === "linux" ? (
                <Terminal className="size-7" strokeWidth={1.9} />
              ) : (
                <FileText className="size-7" strokeWidth={1.9} />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[27px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                  {meta.name}
                </h1>
                <Badge variant="neutral">{meta.zh}</Badge>
              </div>
              <p className="mt-2 max-w-2xl text-[13.5px] leading-6 text-zinc-500 dark:text-zinc-400">
                {meta.desc}
              </p>
              <p className="mt-3 text-[12px] text-zinc-400 dark:text-zinc-500">
                {items.length} 个产品 · {totalVersions} 个版本 · 每个版本提供多来源下载与校验码
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* products */}
      <div className="container-page space-y-12 pt-12">
        {items.map((product) => {
          const releases = getProductReleases(product.slug);
          return (
            <section key={product.slug} id={product.slug}>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <ProductMark product={product} />
                  <div>
                    <Link
                      href={`/product/${product.slug}/`}
                      className="group inline-flex items-center gap-1.5 text-[18px] font-semibold tracking-tight text-zinc-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-300"
                    >
                      {product.name}
                      <ArrowUpRight className="size-3.5 text-zinc-300 transition-colors group-hover:text-brand-500 dark:text-zinc-600" />
                    </Link>
                    <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                      {product.tagline}
                    </p>
                  </div>
                </div>
                <a
                  href={product.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12px] text-zinc-400 underline-offset-4 transition-colors hover:text-brand-600 hover:underline dark:text-zinc-500"
                >
                  官方页面 ↗
                </a>
              </div>

              <div className="grid gap-3">
                {releases.map((release) => (
                  <ReleaseRow key={release.id} release={release} versions={releases.length} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* other families */}
      <section className="container-page pt-16">
        <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">其他分类</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {families
            .filter((f) => f.id !== family)
            .map((f) => (
              <Link
                key={f.id}
                href={familyHref(f.id)}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-4 py-2.5 text-[13px] font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-brand-400/40"
              >
                {f.name}
                <span className="text-[11px] text-zinc-400">{f.zh}</span>
              </Link>
            ))}
        </div>
      </section>
    </>
  );
}
