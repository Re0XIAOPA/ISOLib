import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, FileText, Terminal } from "lucide-react";
import {
  families,
  familyHref,
  familyMeta,
  formatBytes,
  getLatestRelease,
  getProductsByFamily,
  getProductReleases,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import type { Family } from "@/lib/types";
import { PageHero } from "@/components/page-hero";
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
    description: `${meta.desc} 全部版本提供 SHA-256 校验码与多来源下载链接。${SITE.name} 只做索引，不托管镜像文件。`,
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

      <PageHero
        lines={[{ text: meta.name }]}
        subtitle={
          <>
            {meta.zh} · {items.length} 个产品 · {totalVersions} 个版本
            <br />
            {meta.desc}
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
          <span className="text-ink-600">{meta.name}</span>
        </nav>

        <div className="mx-auto max-w-[520px] space-y-2.5">
          {items.map((product) => {
            const latest = getLatestRelease(product.slug);
            return (
              <Link
                key={product.slug}
                href={`/product/${product.slug}/`}
                className="option-pill"
              >
                <span className="option-radio" />
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-amethyst-50 text-amethyst-500">
                  {family === "windows" ? (
                    <WindowsMark className="size-3.5" />
                  ) : family === "linux" ? (
                    <Terminal className="size-3.5" strokeWidth={2} />
                  ) : (
                    <FileText className="size-3.5" strokeWidth={2} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{product.name}</span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-ink-400">
                    {product.tagline}
                  </span>
                </span>
                {latest ? (
                  <span className="shrink-0 text-right text-[11px] text-ink-400">
                    <span className="block">{latest.version}</span>
                    <span className="block">≈ {formatBytes(latest.size_bytes)}</span>
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        <div className="mx-auto mt-10 max-w-[520px]">
          <p className="text-center text-[11.5px] text-ink-400">其他分类</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            {families
              .filter((f) => f.id !== family)
              .map((f) => (
                <Link
                  key={f.id}
                  href={familyHref(f.id)}
                  className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                >
                  {f.name}
                </Link>
              ))}
            <Link
              href="/search/"
              className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
            >
              搜索全部
            </Link>
          </div>
        </div>

        <p className="mx-auto mt-10 max-w-[520px] text-center text-[11.5px] leading-5 text-ink-400">
          点产品进入版本列表，或直接用 <Link href="/" className="text-amethyst-500 hover:underline">首页的分步向导</Link> 逐步挑选。
        </p>
      </div>
    </>
  );
}
