import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink } from "lucide-react";
import {
  familyHref,
  familyMeta,
  formatBytes,
  getProduct,
  getProductReleases,
  getProductsByFamily,
  productHref,
  products,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import { absoluteUrl } from "@/lib/utils";
import { PageHero } from "@/components/page-hero";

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
  const siblings = getProductsByFamily(product.family).filter((p) => p.slug !== product.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${product.name} 版本列表`,
    url: absoluteUrl(productHref(product.slug)),
    itemListElement: releases.map((r, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${product.name} ${r.version}`,
      url: absoluteUrl(`/release/${r.id}/`),
    })),
  };

  const rows = (list: typeof releases) =>
    list.map((release) => (
      <Link
        key={release.id}
        href={`/release/${release.id}/`}
        className="option-pill items-start"
      >
        <span className="option-radio mt-1" />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-semibold">{release.version}</span>
            {release.latest ? <span className="badge-latest">最新</span> : null}
          </span>
          <span className="mt-1 block text-[11.5px] leading-5 text-ink-400">
            Build {release.build} · {release.edition} · {release.arch} · {release.language_name}
          </span>
        </span>
        <span className="shrink-0 text-[11.5px] text-ink-400">≈ {formatBytes(release.size_bytes)}</span>
        <ChevronRight className="mt-1 size-4 shrink-0 text-amethyst-300" />
      </Link>
    ));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageHero
        lines={[{ text: product.name }]}
        subtitle={
          <>
            {product.tagline}
            <br />
            {product.vendor} · {releases.length} 个版本 · {current.name}
          </>
        }
      />

      <div className="container-flow pb-20 pt-12">
        <nav
          className="mb-6 flex items-center justify-center gap-1.5 text-[12px] text-ink-400"
          aria-label="面包屑"
        >
          <Link href="/" className="transition-colors hover:text-amethyst-500">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <Link href={familyHref(product.family)} className="transition-colors hover:text-amethyst-500">
            {current.name}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{product.name}</span>
        </nav>

        <div className="mx-auto max-w-[520px]">
          {supported.length ? (
            <>
              <p className="group-divider">受支持 · {supported.length}</p>
              <div className="space-y-2.5">{rows(supported)}</div>
            </>
          ) : null}

          {discontinued.length ? (
            <>
              <p className="group-divider">已停止支持 · {discontinued.length}</p>
              <div className="space-y-2.5">{rows(discontinued)}</div>
            </>
          ) : null}

          <div className="mt-8 rounded-xl bg-amethyst-50 px-4 py-3.5 text-[11.5px] leading-5 text-ink-600">
            {product.description}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <a
              href={product.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amethyst-500 hover:underline"
            >
              厂商官方页面
              <ExternalLink className="size-3.5" />
            </a>
            <span className="text-ink-400/50">·</span>
            <span className="text-[12px] text-ink-400">版本策略：{product.cadence}</span>
          </div>

          {siblings.length ? (
            <div className="mt-10">
              <p className="text-center text-[11.5px] text-ink-400">{current.name} 下的其他产品</p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {siblings.map((item) => (
                  <Link
                    key={item.slug}
                    href={productHref(item.slug)}
                    className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                  >
                    {item.name}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
