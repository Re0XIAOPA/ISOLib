import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Tag } from "lucide-react";
import {
  formatBytes,
  formatDate,
  getProduct,
  getProductReleases,
  localizedProduct,
  productPath,
  products,
  releasePath,
} from "@/lib/data";
import { familyText, isLocale, languageLabel, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { absoluteUrl } from "@/lib/utils";
import type { Family } from "@/lib/types";

export function generateStaticParams() {
  return ["cn", "en"].flatMap((locale) =>
    products.map((p) => ({ locale, family: p.family, product: p.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; family: string; product: string }>;
}): Promise<Metadata> {
  const { locale: raw, family, product: slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const product = getProduct(slug);
  if (!product || product.family !== family) return {};
  const local = localizedProduct(product, locale);
  const path = productPath(product.slug);

  return {
    title:
      locale === "cn"
        ? `${local.name} 镜像下载（全部版本与校验码）`
        : `${local.name} ISO downloads (all versions and checksums)`,
    description: `${local.tagline} ${local.description}`.slice(0, 180),
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: { url: absoluteUrl(localeHref(locale, path)), description: local.tagline },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; family: string; product: string }>;
}) {
  const { locale: raw, family, product: slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const product = getProduct(slug);
  if (!product || product.family !== family) notFound();

  const local = localizedProduct(product, locale);
  const familyMeta = familyText[locale][product.family as Family];
  const releaseList = getProductReleases(slug);
  const supported = releaseList.filter((r) => r.support_status === "supported");
  const discontinued = releaseList.filter((r) => r.support_status === "discontinued");
  const others = products.filter((p) => p.family === product.family && p.slug !== slug);
  const versionCount = new Set(releaseList.map((r) => `${r.version}::${r.build}`)).size;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: local.name,
    numberOfItems: releaseList.length,
    itemListElement: releaseList.map((release, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: `${local.name} ${versionLabel(locale, release.version)} ${release.arch} ${languageLabel(locale, release.language, release.language_name)}`,
      url: absoluteUrl(localeHref(locale, releasePath(release))),
    })),
  };

  // 同一版本的多语言 / 多架构合并成一行，语言标签单独进入具体镜像
  const groupsOf = (list: typeof releaseList) => {
    const map = new Map<string, typeof releaseList>();
    for (const release of list) {
      const key = `${release.version}::${release.build}`;
      map.set(key, [...(map.get(key) ?? []), release]);
    }
    return Array.from(map.entries());
  };

  const versionRow = ([key, items]: [string, typeof releaseList]) => {
    const lead = items[0];
    return (
      <div key={key} className="version-row">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="size-4 text-amethyst-500" strokeWidth={2} aria-hidden="true" />
              <span className="text-[1.1875rem] font-bold text-ink-900">
                {versionLabel(locale, lead.version)}
              </span>
              {items.some((r) => r.latest) ? <span className="badge-latest">{dict.flow.latest}</span> : null}
            </div>
            <p className="mt-1.5 text-[1rem] text-ink-600">
              {[lead.build, lead.channel, `${items.length} ${locale === "cn" ? "个镜像" : "images"}`]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="shrink-0 text-right text-[1rem] text-ink-400">
            ≈ {formatBytes(lead.size_bytes)}
            {lead.eol ? (
              <span className="mt-1 block text-[0.9375rem]">
                {dict.release.supportUntil} {formatDate(lead.eol)}
              </span>
            ) : null}
          </div>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {items.map((release) => (
            <Link
              key={release.id}
              href={localeHref(locale, releasePath(release))}
              className="version-tile justify-between text-left"
            >
              <span className="min-w-0">
                <span className="block">{languageLabel(locale, release.language, release.language_name)}</span>
                <span className="mt-0.5 block text-[0.8125rem] font-normal text-ink-400">
                  {dict.release.arch} {release.arch}
                </span>
                <span className="mt-0.5 block text-[0.8125rem] font-normal text-ink-400">
                  {dict.release.edition} {release.edition}
                </span>
              </span>
              <ChevronRight className="size-3.5 shrink-0 text-amethyst-400" />
            </Link>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-20" />}
        lines={[{ text: local.name }]}
        subtitle={
          <>
            {local.tagline}
            <br />
            {product.vendor} · {familyMeta.label} · {dict.product.count(versionCount)}
          </>
        }
      />

      <div className="container-page pb-16 pt-10">
        <nav
          className="mb-6 flex flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={localeHref(locale, product.family)}
            className="hover:text-amethyst-500"
          >
            {familyMeta.label}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{local.name}</span>
        </nav>

        <div className="mx-auto w-full space-y-2.5">
          {supported.length ? (
            <>
              <p className="group-divider mt-0">{dict.product.supportedGroup(supported.length)}</p>
              {groupsOf(supported).map(versionRow)}
            </>
          ) : null}

          {discontinued.length ? (
            <>
              <p className="group-divider">
                {dict.product.stoppedGroup(discontinued.length)}
              </p>
              {groupsOf(discontinued).map(versionRow)}
            </>
          ) : null}
        </div>

        <div className="mx-auto w-full pt-10">
          <div className="rounded-xl bg-amethyst-50/70 px-6 py-5 text-[1rem] leading-8 text-ink-600">
            {local.description}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-[0.9375rem]">
            <span className="text-ink-400">
              {dict.product.cadence} · {local.cadence}
            </span>
          </div>
        </div>

        {others.length ? (
          <>
            <p className="mt-10 text-center text-[0.8125rem] text-ink-400">
              {dict.product.otherProducts(familyMeta.label)}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {others.map((item) => (
                <Link
                  key={item.slug}
                  href={localeHref(locale, productPath(item.slug))}
                  className="rounded-full border-[1.5px] border-[#b7d5f4] px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                >
                  {localizedProduct(item, locale).name}
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
