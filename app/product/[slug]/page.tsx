import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink, Info, ShieldCheck } from "lucide-react";
import {
  familyHref,
  familyMeta,
  getProduct,
  getProductReleases,
  getProductsByFamily,
  productHref,
  products,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import { absoluteUrl } from "@/lib/utils";
import { ReleaseRow } from "@/components/release-card";
import { ProductMark } from "@/components/product-mark";
import { ProductCard } from "@/components/product-card";
import { Badge } from "@/components/ui/badge";

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  const releases = getProductReleases(slug);
  return {
    title: `${product.name} 镜像下载 · ${releases.length} 个版本`,
    description: `${product.description.slice(0, 120)}… 提供 ${releases.length} 个版本的官方文件信息、SHA-256 校验码与多网盘下载来源。`,
    alternates: { canonical: productHref(slug) },
    openGraph: {
      title: `${product.name} 镜像下载 · ${SITE.name}`,
      description: product.tagline,
      url: absoluteUrl(productHref(slug)),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const releases = getProductReleases(slug);
  const supported = releases.filter((r) => r.support_status === "supported");
  const discontinued = releases.filter((r) => r.support_status === "discontinued");
  const current = familyMeta(product.family);
  const siblings = getProductsByFamily(product.family)
    .filter((p) => p.slug !== product.slug)
    .slice(0, 3);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${product.name} 镜像版本`,
    url: absoluteUrl(productHref(slug)),
    itemListElement: releases.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${product.name} ${r.version} ${r.arch} ${r.language_name}`,
      url: absoluteUrl(`/release/${r.id}/`),
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="container-page pt-8">
        <nav
          className="flex flex-wrap items-center gap-1.5 text-[12px] text-zinc-400 dark:text-zinc-500"
          aria-label="面包屑"
        >
          <Link href="/" className="transition-colors hover:text-brand-600 dark:hover:text-brand-300">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={familyHref(product.family)}
            className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
          >
            {current.name}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-zinc-600 dark:text-zinc-300">{product.name}</span>
        </nav>
      </div>

      <section className="container-page pt-6">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* main */}
          <div>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <ProductMark product={product} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[26px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                    {product.name}
                  </h1>
                  <Badge variant="neutral">{product.vendor}</Badge>
                  <Badge variant="outline">{releases.length} 个版本</Badge>
                </div>
                <p className="mt-2 text-[13.5px] leading-6 text-zinc-600 dark:text-zinc-300">
                  {product.tagline}
                </p>
                <p className="mt-3 text-[13px] leading-7 text-zinc-500 dark:text-zinc-400">
                  {product.description}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {product.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-zinc-200/80 bg-zinc-50 px-2 py-0.5 text-[11.5px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400"
                    >
                      {t}
                    </span>
                  ))}
                  <a
                    href={product.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-zinc-600 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
                  >
                    官方下载页
                    <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-9">
              {supported.length > 0 && (
                <div>
                  <div className="mb-3 flex items-center gap-3">
                    <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                      当前支持版本
                    </h2>
                    <span className="h-px flex-1 bg-zinc-200/80 dark:bg-white/10" />
                    <span className="text-[11.5px] text-zinc-400">{supported.length} 个</span>
                  </div>
                  <div className="grid gap-3">
                    {supported.map((r) => (
                      <ReleaseRow key={r.id} release={r} versions={releases.length} />
                    ))}
                  </div>
                </div>
              )}

              {discontinued.length > 0 && (
                <div className="mt-10">
                  <div className="mb-3 flex items-center gap-3">
                    <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                      已停止支持的版本
                    </h2>
                    <span className="h-px flex-1 bg-zinc-200/80 dark:bg-white/10" />
                    <span className="text-[11.5px] text-zinc-400">{discontinued.length} 个</span>
                  </div>
                  <div className="grid gap-3 opacity-90">
                    {discontinued.map((r) => (
                      <ReleaseRow key={r.id} release={r} versions={releases.length} />
                    ))}
                  </div>
                  <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-5 text-zinc-400 dark:text-zinc-500">
                    <Info className="mt-0.5 size-3.5 shrink-0" />
                    这些版本已不再获得官方安全更新，仅建议用于兼容性测试、离线环境或旧设备重装。
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* side */}
          <aside className="lg:sticky lg:top-24 lg:h-fit">
            <div className="card p-5">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-zinc-400">
                版本档案
              </h2>
              <dl className="mt-4 space-y-3 text-[12.5px]">
                {[
                  { k: "厂商", v: product.vendor },
                  { k: "分类", v: current.name },
                  { k: "版本策略", v: product.cadence },
                  {
                    k: "收录版本",
                    v: `${releases.length} 个（${supported.length} 个支持中）`,
                  },
                  {
                    k: "语言",
                    v: Array.from(new Set(releases.map((r) => r.language_name))).join(" / "),
                  },
                  {
                    k: "架构",
                    v: Array.from(new Set(releases.map((r) => r.arch))).join(" / "),
                  },
                ].map((row) => (
                  <div key={row.k} className="flex gap-3">
                    <dt className="w-16 shrink-0 text-zinc-400 dark:text-zinc-500">{row.k}</dt>
                    <dd className="min-w-0 text-zinc-700 dark:text-zinc-200">{row.v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-5 rounded-xl border border-emerald-500/15 bg-emerald-50/70 p-3 dark:border-emerald-400/15 dark:bg-emerald-500/[0.07]">
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="size-3.5" />
                  建议下载后校验
                </p>
                <p className="mt-1 text-[11.5px] leading-5 text-emerald-700/80 dark:text-emerald-300/70">
                  每个版本详情页都提供 SHA-256（若官方公布）。制作启动盘前先比对，避免拿到被篡改的文件。
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {siblings.length > 0 && (
        <section className="container-page pt-16">
          <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
            {current.name} 分类下的其他产品
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {siblings.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
