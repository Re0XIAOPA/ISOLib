import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  getProduct,
  getProductReleases,
  getProductsByFamily,
  localizedProduct,
  productPath,
  products,
  releasePath,
  releaseVersionPath,
  routeSlug,
} from "@/lib/data";
import { familyText, isLocale, languageLabel, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { ToolProductView } from "@/components/tool-product-view";
import { absoluteUrl } from "@/lib/utils";
import { breadcrumbJsonLd, ogImages } from "@/lib/seo";
import type { Family, SupportStatus } from "@/lib/types";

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
        ? product.kind === "tool"
          ? `${local.name} 下载与使用步骤`
          : product.family === "office"
            ? `${local.name} 官方部署与校验`
            : `${local.name} 镜像下载（全部版本与校验码）`
        : product.kind === "tool"
          ? `${local.name} download & usage`
          : product.family === "office"
            ? `${local.name} official deployment & checksums`
            : `${local.name} ISO downloads (all versions and checksums)`,
    description: `${local.tagline} ${local.description}`.slice(0, 180),
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: { url: absoluteUrl(localeHref(locale, path)), description: local.tagline, images: ogImages() },
  };
}

type VersionGroup = {
  key: string;
  version: string;
  build: string;
  codename: string | null;
  eol: string | null;
  latest: boolean;
  supportStatus: SupportStatus;
  href: string;
  count: number;
  archs: string[];
};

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

  // 激活工具 / Office Tool Plus：下载步骤与 ISO 不同，走独立的工具详情视图
  if (product.kind === "tool") {
    return <ToolProductView locale={locale} product={product} />;
  }

  const local = localizedProduct(product, locale);
  const familyMeta = familyText[locale][product.family as Family];
  const releaseList = getProductReleases(slug);
  const others = getProductsByFamily(product.family).filter((p) => p.slug !== slug);
  const versionCount = new Set(releaseList.map((r) => routeSlug(r.version))).size;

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

  const groups: VersionGroup[] = Array.from(
    releaseList
      .reduce((map, release) => {
        const key = routeSlug(release.version);
        const list = map.get(key);
        if (list) {
          list.push(release);
        } else {
          map.set(key, [release]);
        }
        return map;
      }, new Map<string, typeof releaseList>())
      .entries(),
  ).map(([key, items]) => {
    const lead = items[0];
    const archs = Array.from(new Set(items.map((item) => item.arch)));
    return {
      key,
      version: lead.version,
      build: lead.build,
      codename: lead.codename ?? null,
      eol: lead.eol,
      latest: items.some((item) => item.latest),
      supportStatus: lead.support_status,
      href: localeHref(locale, releaseVersionPath(lead)),
      count: items.length,
      archs,
    };
  });

  const supported = groups.filter((group) => group.supportStatus === "supported");
  const discontinued = groups.filter((group) => group.supportStatus === "discontinued");
  const visibleSections =
    supported.length && discontinued.length
      ? [
          { title: dict.product.supportedGroup(supported.length), items: supported },
          { title: dict.product.stoppedGroup(discontinued.length), items: discontinued },
        ]
      : [{ title: "", items: groups }];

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

      <div className="container-detail pb-16 pt-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              breadcrumbJsonLd([
                { name: dict.common.home, path: localeHref(locale) },
                { name: familyMeta.label, path: localeHref(locale, product.family) },
                { name: local.name, path: localeHref(locale, productPath(product.slug)) },
              ]),
            ),
          }}
        />
        <nav
          className="mb-6 flex w-full flex-wrap items-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={localeHref(locale, product.family)} className="hover:text-amethyst-500">
            {familyMeta.label}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{local.name}</span>
        </nav>

        <section className="stage" aria-label={dict.flow.step3}>
          <h2 className="step-title">{dict.flow.step3}</h2>
          <p className="step-hint">
            {locale === "cn"
              ? "先选版本，下一页继续选择版本类型、语言与架构"
              : "Pick a version, then continue to edition, language and architecture on the next pages"}
          </p>

          <div className="stage-body mx-auto w-full max-w-[576px] space-y-6">
            {visibleSections.map((section) => (
              <div key={section.title || "all"}>
                {section.title ? (
                  <p className="mb-3 text-center text-[0.8125rem] font-semibold tracking-wide text-ink-400">
                    {section.title}
                  </p>
                ) : null}
                <div className="space-y-3">
                  {section.items.map((group) => {
                    const sub = [
                      group.codename,
                      group.eol ? `${locale === "cn" ? "支持至" : "Supported until"} ${group.eol}` : "",
                      `${dict.product.count(group.count)} · ${group.archs.join(" / ")}`,
                    ]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <Link
                        key={group.key}
                        href={group.href}
                        className="option-pill option-pill-stacked"
                      >
                        <span className="option-radio" />
                        <span className="option-main">
                          <span className="option-title font-bold">
                            {versionLabel(locale, group.version)}
                          </span>
                          {sub ? <span className="option-sub">{sub}</span> : null}
                        </span>
                        {group.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
                        <span className="inline-flex shrink-0 items-center justify-center text-amethyst-400">
                          <ChevronRight className="size-5" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="mx-auto w-full max-w-[576px] pt-10">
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
