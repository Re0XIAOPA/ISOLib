import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import {
  formatBytes,
  formatDate,
  getProduct,
  getProductReleases,
  localizedProduct,
  products,
} from "@/lib/data";
import { familyText, isLocale, languageLabel, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { absoluteUrl } from "@/lib/utils";

export function generateStaticParams() {
  return ["cn", "en"].flatMap((locale) => products.map((p) => ({ locale, slug: p.slug })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const product = getProduct(slug);
  if (!product) return {};
  const local = localizedProduct(product, locale);

  return {
    title:
      locale === "cn"
        ? `${local.name} 镜像下载（全部版本与校验码）`
        : `${local.name} ISO downloads (all versions and checksums)`,
    description: local.tagline,
    alternates: {
      canonical: `/${locale}/product/${slug}/`,
      languages: { "zh-CN": `/cn/product/${slug}/`, en: `/en/product/${slug}/` },
    },
    openGraph: { url: absoluteUrl(`/${locale}/product/${slug}/`), description: local.tagline },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const product = getProduct(slug);
  if (!product) return null;

  const local = localizedProduct(product, locale);
  const family = familyText[locale][product.family];
  const releaseList = getProductReleases(slug);
  const supported = releaseList.filter((r) => r.support_status === "supported");
  const discontinued = releaseList.filter((r) => r.support_status === "discontinued");
  const others = products.filter((p) => p.family === product.family && p.slug !== slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: local.name,
    numberOfItems: releaseList.length,
    itemListElement: releaseList.map((release, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: `${local.name} ${versionLabel(locale, release.version)} ${release.arch} ${languageLabel(locale, release.language, release.language_name)}`,
      url: absoluteUrl(localeHref(locale, `release/${release.id}/`)),
    })),
  };

  const pill = (release: (typeof releaseList)[number]) => (
    <Link
      key={release.id}
      href={localeHref(locale, `release/${release.id}/`)}
      className="option-pill"
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{versionLabel(locale, release.version)}</span>
          {release.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
        </span>
        <span className="mt-1 block truncate text-[0.875rem] text-[#94a3b8]">
          {[release.build, release.edition, release.arch, languageLabel(locale, release.language, release.language_name)]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </span>
      <span className="shrink-0 text-right text-[0.9375rem] text-ink-400">
        ≈ {formatBytes(release.size_bytes)}
        {release.eol ? (
          <span className="mt-1 block text-[0.875rem]">
            {dict.release.supportUntil} {formatDate(release.eol)}
          </span>
        ) : null}
      </span>
      <ChevronRight className="size-5 shrink-0 text-amethyst-400" />
    </Link>
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        lines={[{ text: local.name }]}
        subtitle={
          <>
            {local.tagline}
            <br />
            {product.vendor} · {family.label} · {dict.product.count(releaseList.length)}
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
            href={localeHref(locale, `browse/${product.family}/`)}
            className="hover:text-amethyst-500"
          >
            {family.label}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{local.name}</span>
        </nav>

        <div className="mx-auto w-full max-w-[880px] space-y-2.5">
          {supported.length ? (
            <>
              <p className="group-divider mt-0">{dict.product.supportedGroup(supported.length)}</p>
              {supported.map(pill)}
            </>
          ) : null}

          {discontinued.length ? (
            <>
              <p className="group-divider">
                {dict.product.stoppedGroup(discontinued.length)}
              </p>
              {discontinued.map(pill)}
            </>
          ) : null}
        </div>

        <div className="mx-auto w-full max-w-[880px] pt-10">
          <div className="rounded-xl bg-amethyst-50/70 px-6 py-5 text-[1rem] leading-8 text-ink-600">
            {local.description}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-6 text-[0.9375rem]">
            <a
              href={product.official_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-amethyst-600 hover:underline"
            >
              {dict.product.officialPage}
              <ExternalLink className="size-3.5" />
            </a>
            <span className="text-ink-400">
              {dict.product.cadence} · {local.cadence}
            </span>
          </div>
        </div>

        {others.length ? (
          <>
            <p className="mt-10 text-center text-[0.8125rem] text-ink-400">
              {dict.product.otherProducts(family.label)}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {others.map((item) => (
                <Link
                  key={item.slug}
                  href={localeHref(locale, `product/${item.slug}/`)}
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
