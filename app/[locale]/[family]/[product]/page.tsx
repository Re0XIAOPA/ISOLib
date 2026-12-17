import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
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
import { ProductFlow } from "@/components/product-flow";
import { absoluteUrl } from "@/lib/utils";
import type { Family } from "@/lib/types";

export const dynamicParams = false;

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
        ? product.family === "office"
          ? `${local.name} 官方部署与校验`
          : `${local.name} 镜像下载（全部版本与校验码）`
        : product.family === "office"
          ? `${local.name} official deployment & checksums`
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

  // 同一版本的多语言 / 多架构 / 多版本类型合并为一个分步选择组
  const flowGroups = Array.from(
    releaseList
      .reduce((map, release) => {
        const key = `${release.version}::${release.build}`;
        const group = map.get(key) ?? [];
        group.push(release);
        map.set(key, group);
        return map;
      }, new Map<string, typeof releaseList>())
      .entries(),
  ).map(([key, items]) => {
      const lead = items[0];
      return {
        key,
        version: lead.version,
        codename: lead.codename ?? null,
        channel: lead.channel,
        eol: lead.eol,
        latest: items.some((item) => item.latest),
        supportStatus: lead.support_status,
        releases: items.map((release) => ({
          id: release.id,
          version: release.version,
          edition: release.edition,
          arch: release.arch,
          language: release.language,
          languageName: languageLabel(locale, release.language, release.language_name),
          eol: release.eol,
          latest: Boolean(release.latest),
          supportStatus: release.support_status,
          href: localeHref(locale, releasePath(release)),
        })),
      };
    });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-16" />}
        lines={[{ text: local.name }]}
        subtitle={
          <>
            {local.tagline}
            <br />
            {local.vendor} · {familyMeta.label} · {dict.product.count(versionCount)}
          </>
        }
      />

      <div className="container-flow pb-16 pt-10">
        <nav
          className="mx-auto mb-6 flex w-full max-w-[576px] flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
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

        <ProductFlow locale={locale} family={product.family} groups={flowGroups} />

        <div className="container-narrow pt-10">
          <div className="rounded-xl bg-amethyst-50/70 px-6 py-5 text-[1rem] leading-8 text-ink-600">
            {local.description}
          </div>

          {product.family === "office" ? (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <a
                href="https://config.office.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-full bg-amethyst-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amethyst-600"
              >
                {locale === "cn"
                  ? "用微软官方 Config.Office 生成部署配置 →"
                  : "Build deployment config with Microsoft Config.Office →"}
              </a>
            </div>
          ) : null}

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
            <div className="mx-auto mt-3 flex w-full max-w-[576px] flex-wrap items-center justify-center gap-2">
              {others.map((item) => (
                <Link
                  key={item.slug}
                  href={localeHref(locale, productPath(item.slug))}
                  className="rounded-full border-[1.5px] border-amethyst-200 px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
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
