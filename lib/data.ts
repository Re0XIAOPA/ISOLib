import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import type {
  ChangelogEntry,
  Channel,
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
  SupportStatus,
} from "./types";
import { editionLabel, familyText, languageLabel, localeHref, providerNames, type Locale } from "./i18n";

const DATA_ROOT = path.join(process.cwd(), "data");
const CATALOG_ROOT = path.join(DATA_ROOT, "catalog");
const SITE_ROOT = path.join(DATA_ROOT, "site");

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

function listDirs(dir: string): string[] {
  if (!statSync(dir, { throwIfNoEntry: false })) return [];
  return readdirSync(dir)
    .filter((name) => statSync(path.join(dir, name)).isDirectory())
    .sort();
}

const allFamilies: FamilyMeta[] = [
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

type ProductDoc = Product & {
  tagline_en?: string;
  description_en?: string;
  cadence_en?: string;
  tags_en?: string[];
  vendor_en?: string;
  order?: number;
};

type VariantDoc = {
  id: string;
  edition: string;
  language: string;
  language_name: string;
  arch: string;
  filename: string;
  size_bytes: number;
  sha256: string | null;
  sha512?: string | null;
  sha1: string | null;
  latest?: boolean;
  official_url: string;
  notes?: string;
  links?: Omit<Link, "release_id">[];
};

type VersionDoc = {
  version: string;
  build: string;
  channel: string;
  codename?: string | null;
  support_status: string;
  release_date: string;
  eol: string | null;
  variants: VariantDoc[];
};

const productList: Product[] = [];
const productsEn: Record<string, ProductEn> = {};
const releaseList: Release[] = [];
const linkList: Link[] = [];
/** 产品排序权重：目录型产品取 product.json 的 order，展开型产品取清单里的 order */
const orderBySlug: Record<string, number> = {};
/** 官方只发 SHA-512 的文件（如 openSUSE）单独记一份，用于巡检页的“缺校验码”统计 */
const sha512ByVariant: Record<string, string | null> = {};

for (const family of listDirs(CATALOG_ROOT)) {
  for (const slug of listDirs(path.join(CATALOG_ROOT, family))) {
    const productDir = path.join(CATALOG_ROOT, family, slug);
    const productFile = path.join(productDir, "product.json");
    if (!statSync(productFile, { throwIfNoEntry: false })) continue;
    const meta = readJson<ProductDoc>(productFile);
    const product: Product = {
      slug: meta.slug,
      name: meta.name,
      short_name: meta.short_name,
      family: meta.family,
      vendor: meta.vendor,
      tagline: meta.tagline,
      description: meta.description,
      official_url: meta.official_url,
      accent: meta.accent,
      cadence: meta.cadence,
      tags: meta.tags,
      featured: Boolean(meta.featured),
      mark: meta.mark,
    };
    productList.push(product);
    orderBySlug[product.slug] = meta.order ?? 0;
    productsEn[product.slug] = {
      tagline: meta.tagline_en ?? meta.tagline,
      description: meta.description_en ?? meta.description,
      cadence: meta.cadence_en ?? meta.cadence,
      vendor: meta.vendor_en,
    };

    const versionsDir = path.join(productDir, "versions");
    if (!statSync(versionsDir, { throwIfNoEntry: false })) continue;
    for (const file of readdirSync(versionsDir).filter((f) => f.endsWith(".json")).sort()) {
      const doc = readJson<VersionDoc>(path.join(versionsDir, file));
      for (const variant of doc.variants) {
        releaseList.push({
          id: variant.id,
          product_slug: product.slug,
          version: doc.version,
          build: doc.build,
          channel: doc.channel as Channel,
          codename: doc.codename ?? null,
          edition: variant.edition,
          language: variant.language,
          language_name: variant.language_name,
          arch: variant.arch,
          filename: variant.filename,
          size_bytes: variant.size_bytes,
          sha256: variant.sha256,
          sha512: variant.sha512 ?? null,
          sha1: variant.sha1,
          release_date: doc.release_date,
          eol: doc.eol,
          support_status: doc.support_status as SupportStatus,
          latest: Boolean(variant.latest),
          official_url: variant.official_url,
          notes: variant.notes,
          links: [],
        });
        sha512ByVariant[variant.id] = variant.sha512 ?? null;
        for (const link of variant.links ?? []) {
          linkList.push({ ...link, release_id: variant.id });
        }
      }
    }
  }
}

/**
 * Windows 全量目录用一份紧凑清单（data/site/windows-catalog.json）展开成产品与版本：
 * 一百多个 ISO 逐建目录并无意义，而且同一版本只是“消费者 / 商业 × x64 / x86 / Arm64”的笛卡尔积。
 * 这里按“产品 → 版本 → 版本类型 × 架构 × 语言”生成，文件名 / 体积 / SHA / 链接默认留空，
 * 站长在清单里补 links 就会出现在下载步骤，没补的版本自然显示为没有可用来源、不可选。
 */
type WSpecEdition = { name: string; note?: string };
type WSpecLanguage = { code: string; name: string };
type WSpecVersion = {
  slug: string;
  version: string;
  build?: string;
  channel?: string;
  support_status?: SupportStatus;
  release_date?: string;
  eol?: string | null;
  editions?: WSpecEdition[];
  archs?: string[];
  languages?: WSpecLanguage[];
  latest?: boolean;
  sha256?: string | null;
  sha512?: string | null;
  links?: Omit<Link, "release_id">[];
};
type WSpecProduct = {
  slug: string;
  name: string;
  short_name?: string;
  mark?: string;
  accent?: string;
  order?: number;
  tagline?: string;
  tagline_en?: string;
  vendor_en?: string;
  description?: string;
  description_en?: string;
  official_url?: string;
  tags?: string[];
  tags_en?: string[];
  featured?: boolean;
  cadence?: string;
  defaults?: { editions?: WSpecEdition[]; archs?: string[]; languages?: WSpecLanguage[] };
  versions: WSpecVersion[];
};
type WSpec = { defaults?: { languages?: WSpecLanguage[] }; products: WSpecProduct[] };

const specPath = path.join(SITE_ROOT, "windows-catalog.json");
if (statSync(specPath, { throwIfNoEntry: false })) {
  const spec = readJson<WSpec>(specPath);
  const fallbackLanguages: WSpecLanguage[] = spec.defaults?.languages ?? [{ code: "zh-CN", name: "简体中文" }];
  const used = new Set(productList.map((item) => item.slug));
  for (const entry of spec.products) {
    if (used.has(entry.slug)) continue;
    const product: Product = {
      slug: entry.slug,
      name: entry.name,
      short_name: entry.short_name ?? entry.name,
      family: "windows",
      vendor: "Microsoft",
      tagline: entry.tagline ?? entry.name,
      description: entry.description ?? entry.tagline ?? entry.name,
      official_url: entry.official_url ?? "https://www.microsoft.com/zh-cn/software-download",
      accent: entry.accent ?? "#0ea5e9",
      cadence: entry.cadence ?? "",
      tags: entry.tags ?? [],
      featured: Boolean(entry.featured),
      mark: entry.mark ?? entry.name.slice(0, 2),
    };
    productList.push(product);
    orderBySlug[product.slug] = entry.order ?? 0;
    productsEn[product.slug] = {
      tagline: entry.tagline_en ?? product.tagline,
      description: entry.description_en ?? product.description,
      cadence: entry.cadence ?? "",
      vendor: entry.vendor_en,
    };

    for (const version of entry.versions) {
      const editions = version.editions ?? entry.defaults?.editions ?? [{ name: "多版本合集" }];
      const archs = version.archs ?? entry.defaults?.archs ?? ["x64"];
      const languages = version.languages ?? entry.defaults?.languages ?? fallbackLanguages;
      editions.forEach((edition, editionIndex) => {
        for (const arch of archs) {
          for (const language of languages) {
            const langTag = language.code.toLowerCase().replace(/[^a-z0-9]+/g, "");
            const id = `${entry.slug}-${version.slug}-${arch}-${langTag}-${editionIndex + 1}`;
            releaseList.push({
              id,
              product_slug: product.slug,
              version: version.version,
              build: version.build ?? "",
              channel: (version.channel ?? "GAC") as Channel,
              edition: edition.name,
              language: language.code,
              language_name: language.name,
              arch,
              filename: "",
              size_bytes: 0,
              sha256: version.sha256 ?? null,
              sha512: version.sha512 ?? null,
              sha1: null,
              release_date: version.release_date ?? "",
              eol: version.eol ?? null,
              support_status: version.support_status ?? "supported",
              latest: Boolean(version.latest),
              official_url: product.official_url,
              notes: edition.note,
              links: [],
            });
            sha512ByVariant[id] = null;
            for (const link of version.links ?? []) {
              linkList.push({ ...link, id: `${link.id}-${id}`, release_id: id });
            }
          }
        }
      });
    }
  }
}

productList.sort((a, b) => (orderBySlug[a.slug] ?? 0) - (orderBySlug[b.slug] ?? 0));

const rawLinksByRelease = linkList.reduce<Record<string, Link[]>>((acc, link) => {
  (acc[link.release_id] ||= []).push(link);
  return acc;
}, {});
releaseList.forEach((release) => {
  release.links = rawLinksByRelease[release.id] ?? [];
});

// 下载站只公开展示真正登记了下载地址的版本。
// 无链接版本仍保留在原始数据中，供后续补全，但不进入筛选、镜像页、统计和路由。
const releaseLinkIds = new Set(linkList.map((link) => link.release_id));

export const releases = releaseList.filter((release) => releaseLinkIds.has(release.id)).sort((a, b) => {
  // 最新版本优先，其次中文版本优先（面向国内用户），再按发布日期倒序
  if (Boolean(a.latest) !== Boolean(b.latest)) return a.latest ? -1 : 1;
  if (a.release_date === b.release_date) {
    const langRank = (r: Release) => (r.language === "zh-CN" ? 0 : 1);
    if (langRank(a) !== langRank(b)) return langRank(a) - langRank(b);
    return a.id.localeCompare(b.id);
  }
  if (!a.release_date) return 1;
  if (!b.release_date) return -1;
  return a.release_date < b.release_date ? 1 : -1;
});
export const products = productList.filter((product) =>
  releases.some((release) => release.product_slug === product.slug),
);
export const families = allFamilies.filter((family) =>
  products.some((product) => product.family === family.id),
);
export const links = linkList;
export const providers = readJson<Provider[]>(path.join(SITE_ROOT, "providers.json"));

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
  direct: Link[];
  signin: Link[];
}

export function getLinkGroups(releaseId: string): LinkGroups {
  const all = getReleaseLinks(releaseId);
  return {
    direct: all.filter((l) => !l.requires_signin),
    signin: all.filter((l) => l.requires_signin),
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
  const verified = releases.filter((r) => r.sha256 || r.sha512).length;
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

/** 是否有校验码（SHA-256 或只有 SHA-512） */
export function digestOf(releaseId: string): { sha256: string | null; sha512: string | null } {
  const release = releaseMap.get(releaseId);
  return { sha256: release?.sha256 ?? null, sha512: release?.sha512 ?? null };
}

/** 巡检页用的校验码覆盖情况：哪些产品还有镜像没补 SHA，分别缺多少 */
export function shaAudit() {
  const missingList = releases.filter((r) => !r.sha256 && !r.sha512);
  const sha512Only = releases.filter((r) => !r.sha256 && Boolean(r.sha512)).length;
  const counts = new Map<string, number>();
  for (const item of missingList) counts.set(item.product_slug, (counts.get(item.product_slug) ?? 0) + 1);
  const rows = products
    .filter((product) => (counts.get(product.slug) ?? 0) > 0)
    .map((product) => ({ slug: product.slug, name: product.name, count: counts.get(product.slug) ?? 0 }));
  return { total: releases.length, missing: missingList.length, sha512Only, rows };
}

export function lastCheckedAt(): string | null {
  const dates = links
    .map((l) => l.last_checked_at)
    .filter((d): d is string => Boolean(d))
    .sort();
  return dates.length ? dates[dates.length - 1] : null;
}

export function formatBytes(bytes: number): string {
  // 还没登记体积的条目（例如刚建好的 Windows 骨架）显示破折号，而不是 “0 MB”
  if (!bytes || bytes <= 0) return "—";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 1 : 2)} GB`;
  const mb = bytes / 1024 ** 2;
  return `${Math.round(mb)} MB`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  return value.slice(0, 10);
}

export function releaseSummary(release: Release, locale: Locale = "cn"): string {
  return [languageLabel(locale, release.language, release.language_name), release.arch, editionLabel(locale, release.edition)]
    .filter(Boolean)
    .join(" · ");
}

export function releaseTitle(release: Release): string {
  const product = getProduct(release.product_slug);
  return `${product?.name ?? release.product_slug} ${release.version}`;
}

/** 版本名转 URL 段：25H2 → 25h2，24.04.5 LTS → 24.04.5-lts */
export function routeSlug(value: string): string {
  if (value === "滚动版") return "rolling";
  const ascii = value
    .toLowerCase()
    .replace(/[()]/g, " ")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  // 中文取值（例如「多版本合集」「企业版」）转不出字母，过去会得到空串，拼进路由就成了
  // .../26h2//zh-cn/x64 这种带空段、直接 404 的地址。保留原字符即可：浏览器自己会做百分号编码，
  // 既不会为空，也不会像固定别名那样互相撞车。
  if (ascii) return ascii;
  return value.replace(/[\/\\?#%]+/g, "-").trim() || "default";
}

export type ReleaseRoute = {
  family: string;
  product: string;
  version: string;
  edition: string;
  language: string;
  arch: string;
};

export function releaseRoute(release: Release): ReleaseRoute {
  const product = getProduct(release.product_slug);
  return {
    family: product?.family ?? "windows",
    product: release.product_slug,
    version: routeSlug(release.version),
    edition: routeSlug(release.edition),
    language: release.language.toLowerCase(),
    arch: release.arch.toLowerCase(),
  };
}

export function releasePath(release: Release): string {
  const r = releaseRoute(release);
  return [r.family, r.product, r.version, r.edition, r.language, r.arch].join("/");
}

export function productPath(slug: string): string {
  const product = getProduct(slug);
  return product ? `${product.family}/${slug}` : slug;
}

export function familyPath(family: Family): string {
  return family;
}

function routeKey(route: ReleaseRoute): string {
  return [
    route.family,
    route.product,
    route.version,
    route.edition,
    route.language,
    route.arch,
  ].join("/");
}

const releaseRouteMap = new Map(releases.map((release) => [routeKey(releaseRoute(release)), release]));

export function findReleaseByRoute(route: ReleaseRoute): Release | undefined {
  return releaseRouteMap.get(routeKey(route));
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
      subtitle: releaseSummary(release, locale),
      href: localeHref(locale, releasePath(release)),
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
      href: localeHref(locale, productPath(product.slug)),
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
    vendor: overlay?.vendor ?? product.vendor,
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

export const faqItems = readJson<FaqItem[]>(path.join(SITE_ROOT, "faq.json"));
export const changelogEntries = readJson<ChangelogEntry[]>(path.join(SITE_ROOT, "changelog.json"))
  .slice()
  .sort((a, b) => (a.date < b.date ? 1 : -1));
