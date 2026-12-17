import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  findReleasesByLanguageRoute,
  formatBytes,
  getProduct,
  localizedProduct,
  releaseEditionPath,
  releaseLanguagePath,
  releasePath,
  releases,
  releaseRoute,
  releaseVersionPath,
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
  const seen = new Map<
    string,
    { family: string; product: string; version: string; edition: string; language: string }
  >();
  for (const release of releases) {
    const route = releaseRoute(release);
    const key = `${route.family}/${route.product}/${route.version}/${route.edition}/${route.language}`;
    seen.set(key, {
      family: route.family,
      product: route.product,
      version: route.version,
      edition: route.edition,
      language: route.language,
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
    language: string;
  }>;
}): Promise<Metadata> {
  const { locale: raw, family, product: slug, version, edition, language } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const product = getProduct(slug);
  const list = findReleasesByLanguageRoute(slug, version, edition, language);
  const lead = list[0];
  if (!product || product.family !== family || !lead) return {};
  const local = localizedProduct(product, locale);
  const path = releaseLanguagePath(lead);
  const title = `${local.name} ${versionLabel(locale, lead.version)} ${editionLabel(locale, lead.edition)} ${languageLabel(locale, lead.language, lead.language_name)}`;
  return {
    title: locale === "cn" ? `${title} 架构` : `${title} architecture`,
    description:
      locale === "cn"
        ? `选择 ${title} 的下载架构并进入镜像详情。`
        : `Choose the download architecture for ${title} and open the release page.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
  };
}

export default async function ProductLanguagePage({
  params,
}: {
  params: Promise<{
    locale: string;
    family: string;
    product: string;
    version: string;
    edition: string;
    language: string;
  }>;
}) {
  const { locale: raw, family, product: slug, version, edition, language } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const product = getProduct(slug);
  const list = findReleasesByLanguageRoute(slug, version, edition, language);
  if (!product || product.family !== family || !list.length) notFound();

  const local = localizedProduct(product, locale);
  const lead = list[0];
  const versionHref = localeHref(locale, releaseVersionPath(lead));
  const editionHref = localeHref(locale, releaseEditionPath(lead));

  const options: StepOption[] = list.map((release) => ({
    key: release.id,
    href: localeHref(locale, releasePath(release)),
    title: release.arch,
    subtitle: [release.filename, formatBytes(release.size_bytes)].filter(Boolean).join(" · "),
  }));

  return (
    <>
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-16" />}
        lines={[{ text: `${local.name} ${versionLabel(locale, lead.version)}` }]}
        subtitle={`${editionLabel(locale, lead.edition)} · ${languageLabel(locale, lead.language, lead.language_name)} · ${dict.flow.stepArch}`}
      />
      <StepChoicePage
        locale={locale}
        product={product}
        trail={[
          { label: versionLabel(locale, lead.version), href: versionHref },
          { label: editionLabel(locale, lead.edition), href: editionHref },
          { label: languageLabel(locale, lead.language, lead.language_name) },
        ]}
        step={4}
        title={dict.flow.stepArch}
        hint={
          locale === "cn"
            ? "选择架构后进入镜像详情页，查看校验码与全部下载源"
            : "Pick an architecture to open the release page with checksum and all sources"
        }
        options={options}
        backHref={editionHref}
        backLabel={locale === "cn" ? "返回重新选择语言" : "Back to languages"}
      />
      <p className="sr-only">{dict.flow.stepArch}</p>
    </>
  );
}