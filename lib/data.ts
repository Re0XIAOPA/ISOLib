import productsJson from "@/data/products.json";
import productsEnJson from "@/data/products.en.json";
import releasesJson from "@/data/releases.json";
import linksJson from "@/data/links.json";
import providersJson from "@/data/providers.json";
import faqJson from "@/data/faq.json";
import changelogJson from "@/data/changelog.json";
import type {
  ChangelogEntry,
  FaqItem,
  Family,
  FamilyMeta,
  Link,
  LinkStatus,
  Product,
  ProductEn,
  Provider,
  Release,
  SearchEntry,
} from "./types";
import { familyText, localeHref, providerNames, type Locale } from "./i18n";

export const families: FamilyMeta[] = [
  {
    id: "windows",
    name: "Windows",
    zh: "桌面与服务器系统",
    desc: "Windows 11 / 10 / Server 的官方 ISO，含 Multi-Edition 与企业评估版。",
    gradient: "from-sky-400 via-blue-500 to-indigo-600",
  },
  {
    id: "linux",
    name: "Linux",
    zh: "发行版镜像",
    desc: "Ubuntu、Debian、Rocky、Fedora、Arch，覆盖桌面与服务器场景。",
    gradient: "from-emerald-400 via-teal-500 to-cyan-600",
  },
  {
    id: "office",
    name: "Office",
    zh: "办公套件",
    desc: "Office 2021 与 Office LTSC 2024 的批量授权离线镜像。",
    gradient: "from-rose-400 via-orange-500 to-amber-500",
  },
];

export const products = (productsJson as Product[]).slice();
export const releases = (releasesJson as Release[]).slice().sort((a, b) => {
  // 最新版本优先，其次中文版本优先（面向国内用户），再按发布日期倒序
  if (Boolean(a.latest) !== Boolean(b.latest)) return a.latest ? -1 : 1;
  if (a.release_date === b.release_date) {
    const langRank = (r: Release) => (r.language === "zh-CN" ? 0 : 1);
    if (langRank(a) !== langRank(b)) return langRank(a) - langRank(b);
    return a.id.localeCompare(b.id);
  }
  return a.release_date < b.release_date ? 1 : -1;
});
export const links = linksJson as Link[];
export const providers = providersJson as Provider[];

const productMap = new Map(products.map((p) => [p.slug, p]));
const providerMap = new Map(providers.map((p) => [p.id, p]));
const releaseMap = new Map(releases.map((r) => [r.id, r]));
const linksByRelease = links.reduce<Record<string, Link[]>>((acc, link) => {
  (acc[link.release_id] ||= []).push(link);
  return acc;
}, {});

export function familyMeta(family: Family): FamilyMeta {
  return families.find((f) => f.id === family) ?? families[0];
}

export function getProduct(slug: string): Product | undefined {
  return productMap.get(slug);
}

export function getProvider(id: string): Provider | undefined {
  return providerMap.get(id);
}

export function getRelease(id: string): Release | undefined {
  return releaseMap.get(id);
}

export function getProductReleases(slug: string): Release[] {
  return releases.filter((r) => r.product_slug === slug);
}

export function getReleaseLinks(releaseId: string): Link[] {
  const order = providers.map((p) => p.id);
  return (linksByRelease[releaseId] ?? []).slice().sort((a, b) => {
    return order.indexOf(a.provider) - order.indexOf(b.provider);
  });
}

export interface LinkGroups {
  free: Link[];
  member: Link[];
}

export function getLinkGroups(releaseId: string): LinkGroups {
  const all = getReleaseLinks(releaseId);
  return {
    free: all.filter((l) => !l.requires_membership),
    member: all.filter((l) => l.requires_membership),
  };
}

export function getProductsByFamily(family: Family): Product[] {
  return products.filter((p) => p.family === family);
}

export function getLatestRelease(slug: string): Release | undefined {
  const list = getProductReleases(slug);
  return list.find((r) => r.latest) ?? list[0];
}

export function getFeaturedProducts(): Product[] {
  const featured = products.filter((p) => p.featured);
  return (featured.length ? featured : products).slice(0, 6);
}

export function getStats() {
  const activeLinks = links.filter((l) => l.status === "active").length;
  const deadLinks = links.filter((l) => l.status === "dead").length;
  const uncheckedLinks = links.filter((l) => l.status === "unchecked").length;
  const verified = releases.filter((r) => r.sha256).length;
  return {
    products: products.length,
    releases: releases.length,
    links: links.length,
    providers: providers.length,
    activeLinks,
    deadLinks,
    uncheckedLinks,
    verifiedReleases: verified,
  };
}

export function lastCheckedAt(): string | null {
  const dates = links
    .map((l) => l.last_checked_at)
    .filter((d): d is string => Boolean(d))
    .sort();
  return dates.length ? dates[dates.length - 1] : null;
}

export function formatBytes(bytes: number): string {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  const mb = bytes / 1024 ** 2;
  return `${Math.round(mb)} MB`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

export function releaseSummary(release: Release): string {
  return [release.arch, release.language_name, release.edition]
    .filter(Boolean)
    .join(" · ");
}

export function releaseTitle(release: Release): string {
  const product = getProduct(release.product_slug);
  return `${product?.name ?? release.product_slug} ${release.version}`;
}

export function releaseHref(releaseId: string): string {
  return `/release/${releaseId}/`;
}

export function productHref(slug: string): string {
  return `/product/${slug}/`;
}

export function familyHref(family: Family): string {
  return `/browse/${family}/`;
}

export const linkStatusLabel: Record<LinkStatus, string> = {
  active: "可用",
  dead: "已失效",
  unchecked: "待巡检",
};

export function getLinkSummary() {
  return links.reduce<Record<LinkStatus, number>>(
    (acc, link) => {
      acc[link.status] += 1;
      return acc;
    },
    { active: 0, dead: 0, unchecked: 0 },
  );
}

/** 生成用于客户端即时搜索的精简索引 */
export function buildSearchIndex(locale: Locale): SearchEntry[] {
  const entries: SearchEntry[] = [];
  const nameOf = (product: Product | undefined, slug: string) =>
    (product ? localizedProduct(product, locale).name : slug) || slug;

  for (const release of releases) {
    const product = getProduct(release.product_slug);
    const group = familyMeta(product?.family ?? "windows");
    const name = nameOf(product, release.product_slug);
    const versionInName = name.toLowerCase().includes(release.version.toLowerCase());
    entries.push({
      id: release.id,
      type: "release",
      title: versionInName ? name : `${name} ${release.version}`,
      subtitle: releaseSummary(release),
      href: localeHref(locale, `release/${release.id}/`),
      family: product?.family ?? "windows",
      keywords: [
        product?.name ?? "",
        product?.short_name ?? "",
        release.version,
        release.build,
        release.edition,
        release.arch,
        release.language,
        release.language_name,
        release.filename,
        group.name,
        group.zh,
        release.sha256 ?? "",
      ].join(" "),
      meta: `≈ ${formatBytes(release.size_bytes)}`,
      badge: release.latest ? (locale === "cn" ? "最新" : "Latest") : undefined,
    });
  }

  for (const product of products) {
    const localized = localizedProduct(product, locale);
    entries.push({
      id: `product-${product.slug}`,
      type: "product",
      title: localized.name,
      subtitle: localized.tagline,
      href: localeHref(locale, `product/${product.slug}/`),
      family: product.family,
      keywords: [
        localized.name,
        product.short_name,
        product.vendor,
        product.family,
        familyText[locale][product.family].label,
        familyText[locale][product.family].zh,
        ...product.tags,
      ].join(" "),
      meta:
        locale === "cn"
          ? `${getProductReleases(product.slug).length} 个版本`
          : `${getProductReleases(product.slug).length} versions`,
    });
  }

  return entries;
}

const productsEn = productsEnJson as Record<string, ProductEn>;

/** 带英文覆盖层 / 本地化家族描述的产品 */
export function localizedProduct(product: Product, locale: Locale) {
  if (locale === "cn") {
    return {
      ...product,
      tagline: product.tagline,
      description: product.description,
      cadence: product.cadence,
    };
  }
  const overlay = productsEn[product.slug];
  return {
    ...product,
    tagline: overlay?.tagline ?? product.tagline,
    description: overlay?.description ?? product.description,
    cadence: overlay?.cadence ?? product.cadence,
  };
}

export function productDisplayName(product: Product, locale: Locale): string {
  return localizedProduct(product, locale).name;
}

export function providerLabel(id: string, locale: Locale): string {
  return providerNames[locale][id] ?? id;
}

export const faqItems = faqJson as FaqItem[];
export const changelogEntries = (changelogJson as ChangelogEntry[]).slice().sort((a, b) =>
  a.date < b.date ? 1 : -1,
);
