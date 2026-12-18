import type { Metadata } from "next";
import {
  formatBytes,
  formatDate,
  getProductReleases,
  getProvider,
  getReleaseLinks,
  getReleaseVaultToken,
  localizedProduct,
  productPath,
  products,
  providerLabel,
  releasePath,
} from "@/lib/data";
import { getTool, getToolRawLinks, getToolVaultToken, toolLicense } from "@/lib/tools";
import { familyText, isLocale, languageLabel, localeHref, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { AllLinks, type AllProduct, type AllRelease, type AllTag } from "@/components/all-links";
import { toolStatusTone } from "@/components/status-badge";
import { SITE } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "cn" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  return {
    title: locale === "cn" ? "全部下载链接" : "All download links",
    description:
      locale === "cn"
        ? `${SITE.name} 收录的全部下载链接：按产品与版本展开，查看文件名、校验码与每个下载源的巡检状态。`
        : `Every download link indexed by ${SITE.name}: filter by product, expand a version and inspect filenames, checksums and source status.`,
    alternates: {
      canonical: `/${locale}/status/all`,
      languages: { "zh-CN": "/cn/status/all", en: "/en/status/all" },
    },
  };
}

/** 侧边栏顺序：README → 激活工具 → Office → Windows → Linux（Linux 内部按名称 A-Z） */
const FAMILY_RANK: Record<string, number> = { office: 0, windows: 1, linux: 2, activation: 3 };

export default async function AllLinksPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dictLocale = t(locale);

  const ordered = products
    .slice()
    .sort((a, b) => {
      const ra = FAMILY_RANK[a.family] ?? 9;
      const rb = FAMILY_RANK[b.family] ?? 9;
      if (ra !== rb) return ra - rb;
      if (a.family === "linux") {
        return a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" });
      }
      return 0;
    });

  const makeToolRelease = (slug: string): AllRelease | null => {
    const tool = getTool(slug);
    if (!tool) return null;
    const product = products.find((item) => item.slug === slug);
    if (!product) return null;
    const localized = localizedProduct(product, locale);
    const statusLabel = tool.status_label?.[locale] ?? tool.status_label?.cn ?? "";
    const license = toolLicense(tool, locale);
    const rawVersion = tool.version && tool.version !== "—" ? tool.version : "";
    // 已停止维护的工具没有版本号，数据里可能用状态文字占位；避免和状态标签重复
    const isStatusPlaceholder =
      rawVersion === statusLabel ||
      rawVersion === tool.status_label?.cn ||
      rawVersion === tool.status_label?.en;
    const version = rawVersion && !isStatusPlaceholder ? rawVersion : "";
    const tags: AllTag[] = [];
    if (statusLabel) tags.push({ label: statusLabel, tone: toolStatusTone(tool.status), dot: true });
    if (version) tags.push({ label: version, tone: "info" });
    if (license) tags.push({ label: license, tone: "neutral" });
    if (tool.published_at) tags.push({ label: formatDate(tool.published_at), tone: "neutral" });
    return {
      id: `tool-${tool.slug}`,
      kind: "tool",
      title: localized.name,
      version: version || "—",
      build: "",
      edition: "",
      arch: "",
      language: "",
      filename: "",
      date: tool.published_at ?? "",
      size: "",
      sha: null,
      shaLabel: "",
      href: localeHref(locale, productPath(tool.slug)),
      vaultToken: getToolVaultToken(tool.slug),
      tags,
      links: getToolRawLinks(tool.slug).map((link) => ({
        id: link.id,
        provider: link.kind ?? "official",
        providerName: locale === "en" ? link.name_en?.trim() || link.name : link.name,
        label: link.filename,
        homepage: link.homepage || tool.homepage || null,
        isP2P: false,
        isIndex: false,
        status: "active" as const,
        linkType: undefined,
        accessCode: null,
        signin: false,
      })),
    };
  };

  const groups: AllProduct[] = [];
  const activationReleases: AllRelease[] = [];

  for (const product of ordered) {
    const localized = localizedProduct(product, locale);

    if (product.kind === "tool") {
      const release = makeToolRelease(product.slug);
      if (!release) continue;
      if (product.family === "activation") {
        activationReleases.push(release);
      } else {
        groups.push({
          slug: product.slug,
          name: localized.name,
          family: product.family,
          releases: [release],
        });
      }
      continue;
    }

    groups.push({
      slug: product.slug,
      name: localized.name,
      family: product.family,
      releases: getProductReleases(product.slug).map((release) => ({
        id: release.id,
        title: localized.name.toLowerCase().includes(release.version.toLowerCase())
          ? localized.name
          : `${localized.name} ${release.version}`,
        version: release.version,
        build: release.build,
        edition: release.edition,
        arch: release.arch,
        language: languageLabel(locale, release.language, release.language_name),
        filename: release.filename,
        date: formatDate(release.release_date),
        size: formatBytes(release.size_bytes),
        sha: release.sha256 ?? release.sha512 ?? null,
        shaLabel: release.sha256
          ? dictLocale.release.sha
          : release.sha512
            ? dictLocale.release.sha512
            : dictLocale.release.sha,
        href: localeHref(locale, releasePath(release)),
        vaultToken: getReleaseVaultToken(release.id),
        links: getReleaseLinks(release.id).map((link) => {
          const provider = getProvider(link.provider);
          const isP2P =
            link.link_type === "ed2k" ||
            link.link_type === "magnet" ||
            link.link_type === "torrent";
          return {
            id: link.id,
            provider: link.provider,
            providerName: providerLabel(link.provider, locale),
            homepage:
              provider?.homepage || (link.provider === "official" ? product.official_url : null),
            isP2P,
            isIndex: !isP2P && link.provider === "itellyou",
            linkType: link.link_type,
            status: link.status,
            accessCode: link.access_code,
            signin: link.requires_signin,
          };
        }),
      })),
    });
  }

  if (activationReleases.length > 0) {
    groups.unshift({
      slug: "activation",
      name: familyText[locale].activation.label,
      family: "activation",
      releases: activationReleases,
    });
  }

  return (
    <ContentPage title={dictLocale.status.allTitle} lead={dictLocale.status.allLead}>
      <AllLinks locale={locale} groups={groups} />
    </ContentPage>
  );
}
