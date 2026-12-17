import {
  families,
  formatBytes,
  formatDate,
  getProductReleases,
  getProvider,
  getReleaseLinks,
  getStats,
  localizedProduct,
  products,
  productPath,
  providerLabel,
  releasePath,
} from "@/lib/data";
import {
  familyText,
  languageLabel,
  localeHref,
  t,
  type Locale,
} from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { IsoFile } from "@/components/logo";
import { FlowSteps, type FlowFamily, type FlowProduct } from "@/components/flow-steps";
import { QuickPicks } from "@/components/quick-picks";
import { StartFlowButton } from "@/components/start-flow-button";
import { absoluteUrl } from "@/lib/utils";

/**
 * 首页主体：中文站根路径 / 与 /cn/、英文站 /en/ 共用同一份渲染逻辑。
 * 数据在构建期已静态化，这里只负责按 locale 组装修配好的 props。
 */
export function HomeScreen({ locale }: { locale: Locale }) {
  const dict = t(locale);
  const stats = getStats();

  const flowFamilies: FlowFamily[] = [
    ...families.map((family) => ({
      id: family.id,
      name: familyText[locale][family.id].label,
      zh: familyText[locale][family.id].zh,
      count: products.filter((p) => p.family === family.id).length,
    })),
    {
      id: "office",
      name: familyText[locale].office.label,
      zh: familyText[locale].office.zh,
      count: 1,
    },
  ];

  const flowProducts: FlowProduct[] = products.map((product) => {
    const local = localizedProduct(product, locale);
    return {
      slug: product.slug,
      name: local.name,
      family: product.family,
      tagline: local.tagline,
      href: localeHref(locale, productPath(product.slug)),
      releases: getProductReleases(product.slug).map((release) => ({
        id: release.id,
        version: release.version,
        build: release.build,
        channel: release.channel,
        codename: release.codename ?? null,
        edition: release.edition,
        arch: release.arch,
        language: release.language,
        languageName: languageLabel(locale, release.language, release.language_name),
        filename: release.filename,
        size:
          release.size_bytes > 0
            ? formatBytes(release.size_bytes)
            : (release.notes ?? "").includes("未公布")
              ? locale === "cn"
                ? "微软未公布"
                : "Not published by Microsoft"
              : "—",
        notes: release.notes ?? "",
        sha256: release.sha256,
        sha512: release.sha512 ?? null,
        latest: Boolean(release.latest),
        supportStatus: release.support_status,
        eol: release.eol ? formatDate(release.eol) : null,
        releaseDate: release.release_date,
        official: release.official_url,
        href: localeHref(locale, releasePath(release)),
        links: getReleaseLinks(release.id).map((link) => ({
          id: link.id,
          provider: link.provider,
          providerName: providerLabel(link.provider, locale),
          kind: getProvider(link.provider)?.kind ?? "official",
          url: link.url,
          accessCode: link.access_code,
          status: link.status,
          requiresSignin: link.requires_signin,
          note: link.note ?? "",
        })),
      })),
    };
  });

  // 快捷入口只放公开可见、下载源较稳定的常用系统。
  const pickLabels: Record<string, string> = {};
  const picks = ["ubuntu", "debian", "windows-11", "windows-10"]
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
      { "@type": "HowToStep", position: 1, name: dict.flow.step1, text: dict.flow.hint1 },
      {
        "@type": "HowToStep",
        position: 2,
        name: dict.flow.step2,
        text:
          locale === "cn"
            ? "在分类里选要装的产品，例如 Ubuntu。"
            : "Pick the product inside that family, such as Ubuntu.",
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: dict.flow.step3,
        text:
          locale === "cn"
            ? "按支持状态与版本号挑选，最新版会标注「最新」。"
            : "Filter by support status and version; the newest build is tagged Latest.",
      },
      {
        "@type": "HowToStep",
        position: 4,
        name: dict.flow.step4,
        text:
          locale === "cn"
            ? "按你选的系统会出现构建、版本类型、语言、架构等步骤；确认校验码与体积后再挑来源。"
            : "Steps such as build, edition, language and architecture appear depending on the system; confirm the checksum and size, then pick a source.",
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
        icon={<IsoFile className="h-[76px] w-16" />}
        lines={dict.hero.lines.map((text, index) => ({ text, dim: index === 1 }))}
        subtitle={
          <>
            {dict.hero.sub1}
            <br />
            {dict.hero.sub2}
          </>
        }
        action={<StartFlowButton label={dict.hero.cta} />}
        meta={
          <>
            <p className="hero-count">{dict.hero.count(stats.releases)}</p>
            <QuickPicks
              label={dict.hero.chips}
              items={[
                ...picks.map((product) => ({
                  slug: product.slug,
                  family: product.family,
                  label: pickLabels[product.slug] ?? localizedProduct(product, locale).name,
                  href: localeHref(locale, productPath(product.slug)),
                })),
                {
                  slug: "office",
                  family: "office" as const,
                  label: locale === "cn" ? "Office 全版本" : "Office",
                  href: localeHref(locale, "office"),
                  pickable: false,
                },
              ]}
            />
          </>
        }
      />
      <div id="flow" className="scroll-mt-24">
        <FlowSteps locale={locale} families={flowFamilies} products={flowProducts} />
      </div>
    </>
  );
}
