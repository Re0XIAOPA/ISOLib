import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  findReleasesByEditionRoute,
  getProduct,
  localizedProduct,
  releaseLanguagePath,
  releaseVersionPath,
  releases,
  releaseRoute,
} from "@/lib/data";
import {
  editionLabel,
  isLocale,
  languageLabel,
  localeHref,
  t,
  versionLabel,
  type Locale,
} from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { StepChoicePage, type StepOption } from "@/components/step-choice-page";

export const dynamicParams = false;

export function generateStaticParams() {
  const seen = new Map<string, { family: string; product: string; version: string; edition: string }>();
  for (const release of releases) {
    const route = releaseRoute(release);
    const key = `${route.family}/${route.product}/${route.version}/${route.edition}`;
    seen.set(key, {
      family: route.family,
      product: route.product,
      version: route.version,
      edition: route.edition,
    });
  }
  return ["cn", "en"].flatMap((locale) =>
    Array.from(seen.values()).map((item) => ({ locale, ...item })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    locale: string;
    family: string;
    product: string;
    version: string;
    edition: string;
  }>;
}): Promise<Metadata> {
  const { locale: raw, family, product: slug, version, edition } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const product = getProduct(slug);
  const list = findReleasesByEditionRoute(slug, version, edition);
  const lead = list[0];
  if (!product || product.family !== family || !lead) return {};
  const local = localizedProduct(product, locale);
  const path = releaseLanguagePath(lead).split("/").slice(0, 4).join("/");
  const title = `${local.name} ${versionLabel(locale, lead.version)} ${editionLabel(locale, lead.edition)}`;
  return {
    title: locale === "cn" ? `${title} 语言` : `${title} language`,
    description:
      locale === "cn"
        ? `选择 ${title} 的下载语言。`
        : `Choose a download language for ${title}.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
  };
}

export default async function ProductEditionPage({
  params,
}: {
  params: Promise<{
    locale: string;
    family: string;
    product: string;
    version: string;
    edition: string;
  }>;
}) {
  const { locale: raw, family, product: slug, version, edition } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const product = getProduct(slug);
  const list = findReleasesByEditionRoute(slug, version, edition);
  if (!product || product.family !== family || !list.length) notFound();

  const local = localizedProduct(product, locale);
  const lead = list[0];
  const versionHref = localeHref(locale, releaseVersionPath(lead));

  const byLanguage = new Map<string, typeof list>();
  for (const release of list) {
    const key = release.language.toLowerCase();
    const items = byLanguage.get(key);
    if (items) items.push(release);
    else byLanguage.set(key, [release]);
  }

  const options: StepOption[] = Array.from(byLanguage.entries()).map(([languageKey, items]) => {
    const first = items[0];
    const arches = Array.from(new Set(items.map((item) => item.arch)));
    const countText =
      locale === "cn"
        ? `${items.length} 个镜像 · ${arches.join(" / ")}`
        : `${items.length} images · ${arches.join(" / ")}`;
    return {
      key: languageKey,
      href: localeHref(locale, releaseLanguagePath(first)),
      title: languageLabel(locale, first.language, first.language_name),
      subtitle: `${first.language} · ${countText}`,
    };
  });

  return (
    <>
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-16" />}
        lines={[{ text: `${local.name} ${versionLabel(locale, lead.version)}` }]}
        subtitle={`${editionLabel(locale, lead.edition)} · ${dict.flow.stepLanguage}`}
      />
      <StepChoicePage
        locale={locale}
        product={product}
        trail={[
          { label: versionLabel(locale, lead.version), href: versionHref },
          { label: editionLabel(locale, lead.edition) },
        ]}
        step={3}
        title={dict.flow.stepLanguage}
        hint={
          locale === "cn"
            ? "选好语言后进入下一页继续选择架构"
            : "Pick a language, then continue to architecture on the next page"
        }
        options={options}
        backHref={versionHref}
        backLabel={locale === "cn" ? "返回重新选择版本类型" : "Back to editions"}
      />
      <p className="sr-only">{dict.flow.stepLanguage}</p>
    </>
  );
}