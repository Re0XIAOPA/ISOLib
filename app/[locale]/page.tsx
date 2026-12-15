import Link from "next/link";
import { ArrowDown, FileText } from "lucide-react";
import {
  families,
  formatBytes,
  formatDate,
  getProductReleases,
  getReleaseLinks,
  getStats,
  localizedProduct,
  products,
  providerLabel,
} from "@/lib/data";
import { familyText, isLocale, languageLabel, localeHref, t, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { FlowSteps, type FlowFamily, type FlowProduct } from "@/components/flow-steps";
import { absoluteUrl } from "@/lib/utils";

export function generateStaticParams() {
  return [{ locale: "cn" }, { locale: "en" }];
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const stats = getStats();

  const flowFamilies: FlowFamily[] = families.map((family) => ({
    id: family.id,
    name: familyText[locale][family.id].label,
    zh: familyText[locale][family.id].zh,
    count: products.filter((p) => p.family === family.id).length,
  }));

  const flowProducts: FlowProduct[] = products.map((product) => {
    const local = localizedProduct(product, locale);
    return {
      slug: product.slug,
      name: local.name,
      family: product.family,
      tagline: local.tagline,
      href: localeHref(locale, `product/${product.slug}/`),
      releases: getProductReleases(product.slug).map((release) => ({
        id: release.id,
        version: release.version,
        build: release.build,
        channel: release.channel,
        edition: release.edition,
        arch: release.arch,
        languageName: languageLabel(locale, release.language, release.language_name),
        filename: release.filename,
        size: `≈ ${formatBytes(release.size_bytes)}`,
        sha256: release.sha256,
        latest: Boolean(release.latest),
        supportStatus: release.support_status,
        eol: release.eol ? formatDate(release.eol) : null,
        official: release.official_url,
        href: localeHref(locale, `release/${release.id}/`),
        links: getReleaseLinks(release.id).map((link) => ({
          id: link.id,
          provider: link.provider,
          providerName: providerLabel(link.provider, locale),
          url: link.url,
          accessCode: link.access_code,
          status: link.status,
          requiresMembership: link.requires_membership,
          note: link.note ?? "",
        })),
      })),
    };
  });

  const picks = ["windows-11", "windows-10", "ubuntu", "debian", "office-2021"]
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is (typeof products)[number] => Boolean(p));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name:
      locale === "cn"
        ? "如何在 ISOLib 找到并下载需要的系统镜像"
        : "How to find and download an operating system image on ISOLib",
    totalTime: "PT2M",
    inLanguage: locale === "cn" ? "zh-CN" : "en",
    step: [
      {
        "@type": "HowToStep",
        position: 1,
        name: dict.flow.step1,
        text: dict.flow.hint1,
      },
      {
        "@type": "HowToStep",
        position: 2,
        name: dict.flow.step2,
        text: locale === "cn" ? "在分类里选要装的产品，例如 Windows 11。" : "Pick the product inside that family, such as Windows 11.",
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: dict.flow.step3,
        text:
          locale === "cn"
            ? "按受支持状态、语言与版本号挑选，最新版会标注 Latest。"
            : "Filter by support status, language and version; the newest build is tagged Latest.",
      },
      {
        "@type": "HowToStep",
        position: 4,
        name: dict.flow.step4,
        text:
          locale === "cn"
            ? "按自己已有的网盘会员选择来源，并用页面上的 SHA-256 校验文件。"
            : "Choose a source that matches the membership you already have, and verify with the SHA-256 shown.",
      },
    ],
    url: absoluteUrl(localeHref(locale)),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        size="lg"
        icon={<FileText className="size-16" strokeWidth={1.3} />}
        lines={dict.hero.lines.map((text, index) => ({ text, dim: index === 1 }))}
        subtitle={
          <>
            {dict.hero.sub1}
            <br />
            {dict.hero.sub2}
          </>
        }
        action={
          <a href="#start" className="btn-white">
            {dict.hero.cta}
            <ArrowDown className="size-5" strokeWidth={2.2} />
          </a>
        }
        meta={
          <>
            <p className="hero-count">{dict.hero.count(stats.releases)}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {picks.map((product) => (
                <Link
                  key={product.slug}
                  href={localeHref(locale, `product/${product.slug}/`)}
                  className="chip-dark"
                >
                  {localizedProduct(product, locale).name}
                </Link>
              ))}
            </div>
          </>
        }
      />

      <div id="start">
        <FlowSteps locale={locale} families={flowFamilies} products={flowProducts} />
      </div>
    </>
  );
}
