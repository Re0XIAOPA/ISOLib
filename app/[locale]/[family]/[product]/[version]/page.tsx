import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  findReleasesByVersionRoute,
  getProduct,
  localizedProduct,
  productPath,
  releaseEditionPath,
  releases,
  releaseRoute,
} from "@/lib/data";
import { editionLabel, familyText, isLocale, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { breadcrumbJsonLd } from "@/lib/seo";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { StepChoicePage, type StepOption } from "@/components/step-choice-page";
import flowConfigRaw from "@/data/site/flow.json";

export const dynamicParams = false;

const flowConfig = flowConfigRaw as {
  editionNotes?: Record<string, { cn: string; en: string }>;
};

export function generateStaticParams() {
  const seen = new Map<string, { family: string; product: string; version: string }>();
  for (const release of releases) {
    const route = releaseRoute(release);
    seen.set(`${route.family}/${route.product}/${route.version}`, {
      family: route.family,
      product: route.product,
      version: route.version,
    });
  }
  return ["cn", "en"].flatMap((locale) =>
    Array.from(seen.values()).map((item) => ({ locale, ...item })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; family: string; product: string; version: string }>;
}): Promise<Metadata> {
  const { locale: raw, family, product: slug, version } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const product = getProduct(slug);
  const list = findReleasesByVersionRoute(slug, version);
  const lead = list[0];
  if (!product || product.family !== family || !lead) return {};
  const local = localizedProduct(product, locale);
  const title = `${local.name} ${versionLabel(locale, lead.version)}`;
  const path = releaseEditionPath(lead).split("/").slice(0, 3).join("/");
  return {
    title: locale === "cn" ? `${title} 版本类型` : `${title} editions`,
    description:
      locale === "cn"
        ? `选择 ${title} 的版本类型，然后继续选择语言与架构。`
        : `Choose an edition of ${title}, then continue to language and architecture.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
  };
}

export default async function ProductVersionPage({
  params,
}: {
  params: Promise<{ locale: string; family: string; product: string; version: string }>;
}) {
  const { locale: raw, family, product: slug, version } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const product = getProduct(slug);
  const list = findReleasesByVersionRoute(slug, version);
  if (!product || product.family !== family || !list.length) notFound();

  const local = localizedProduct(product, locale);
  const lead = list[0];
  const editionTitle =
    product.family === "linux"
      ? locale === "cn"
        ? "镜像类型"
        : "Media"
      : locale === "cn"
        ? "版本类型"
        : "Edition";

  const byEdition = new Map<string, typeof list>();
  for (const release of list) {
    const route = releaseRoute(release);
    const items = byEdition.get(route.edition);
    if (items) items.push(release);
    else byEdition.set(route.edition, [release]);
  }

  const options: StepOption[] = Array.from(byEdition.entries()).map(([editionSlug, items]) => {
    const first = items[0];
    const archs = Array.from(new Set(items.map((item) => item.arch)));
    const note = flowConfig.editionNotes?.[first.edition]?.[locale] ?? "";
    const countText =
      locale === "cn"
        ? `${items.length} 个镜像 · ${archs.join(" / ")}`
        : `${items.length} images · ${archs.join(" / ")}`;
    return {
      key: editionSlug,
      href: localeHref(locale, releaseEditionPath(first)),
      title: editionLabel(locale, first.edition),
      subtitle: [note, countText].filter(Boolean).join(" · "),
    };
  });

  const versionPath = releaseEditionPath(lead).split("/").slice(0, 3).join("/");
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            breadcrumbJsonLd([
              { name: dict.common.home, path: localeHref(locale) },
              { name: familyText[locale][product.family].label, path: localeHref(locale, product.family) },
              { name: local.name, path: localeHref(locale, productPath(product.slug)) },
              { name: versionLabel(locale, lead.version), path: localeHref(locale, versionPath) },
            ]),
          ),
        }}
      />
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-16" />}
        lines={[{ text: `${local.name} ${versionLabel(locale, lead.version)}` }]}
        subtitle={
          locale === "cn"
            ? `${local.vendor} · ${editionTitle}`
            : `${local.vendor} · ${editionTitle}`
        }
      />
      <StepChoicePage
        locale={locale}
        product={product}
        trail={[{ label: versionLabel(locale, lead.version) }]}
        title={editionTitle}
        hint={
          locale === "cn"
            ? "选好这一项后进入下一页继续选择语言"
            : "Pick one, then continue to language on the next page"
        }
        options={options}
        backHref={localeHref(locale, `${product.family}/${product.slug}`)}
        backLabel={locale === "cn" ? "返回重新选择版本" : "Back to versions"}
      />
      <p className="sr-only">{dict.flow.step3}</p>
    </>
  );
}
