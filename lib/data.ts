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
import { toolRecords } from "./tools";
import { vaultTokenForRelease } from "./vault-token";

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
    desc: "Microsoft 365 与 Office 2016 / 2019 / 2021 / LTSC 2024 的官方 ODT 部署入口与校验信息。",
    gradient: "from-rose-400 via-orange-500 to-amber-500",
  },
  {
    id: "activation",
    name: "激活工具",
    zh: "激活脚本与工具",
    desc: "MAS、HEU KMS、CMWTAT、DragonKMS 等激活工具与历史归档，GitHub 最新版本自动同步，非 ISO 镜像。",
    gradient: "from-violet-400 via-purple-500 to-fuchsia-600",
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

// 工具类条目（激活工具 / Office Tool Plus）：与系统镜像共享产品列表、分类与搜索，
// 但不进入 releases / 巡检 / 校验码统计；它们的下载 URL 由独立的 tool 分片加密。
for (const tool of toolRecords) {
  const product: Product = {
    slug: tool.slug,
    name: tool.name,
    short_name: tool.short_name ?? tool.name,
    family: tool.family,
    vendor: tool.vendor,
    tagline: tool.tagline,
    description: tool.description,
    official_url: tool.homepage || "",
    accent: tool.accent,
    cadence: tool.status_label?.cn ?? "",
    tags: tool.tags ?? [],
    featured: false,
    mark: tool.mark,
    kind: "tool",
  };
  productList.push(product);
  orderBySlug[product.slug] = tool.order ?? 50;
  productsEn[product.slug] = {
    name: tool.name_en,
    tagline: tool.tagline_en ?? tool.tagline,
    description: tool.description_en ?? tool.description,
    cadence: tool.status_label?.en ?? "",
    vendor: tool.vendor_en,
  };
}

productList.sort((a, b) => (orderBySlug[a.slug] ?? 0) - (orderBySlug[b.slug] ?? 0));

// ---------------------------------------------------------------------------
// 微软官方 Windows 数据（scripts/fetch_windows_official.py 抓取的安全模式结果）
// 1) windows-official.json：Windows Server 静态直链，或显式申请的 24h 签名直链
// 2) windows-hashes.json：Win10/11 官方下载页的 SHA256 表（不调用签名接口）
// ---------------------------------------------------------------------------
type OfficialWindowsItem = {
  id: string;
  product: string;
  version: string;
  build?: string | null;
  channel?: string | null;
  edition: string;
  edition_code?: string | null;
  language: string;
  language_name: string;
  language_name_en?: string | null;
  arch: string;
  filename?: string | null;
  size_bytes?: number | null;
  url: string;
  sha256?: string | null;
  sha256_source?: string | null;
  signature?: string | null;
  expires_at?: number | null;
  fetched_at?: number | null;
  fallback_url?: string | null;
};

type OfficialWindowsPayload = { items?: OfficialWindowsItem[] };

type WindowsHashesPayload = {
  fetched_at?: number;
  win11?: {
    x64?: Record<string, string>;
    arm64?: Record<string, string>;
    china?: {
      x64?: { home?: string; pro?: string };
      arm64?: { home?: string; pro?: string };
    };
  };
  win10?: { x64?: Record<string, string>; x86?: Record<string, string> };
};

function versionKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function officialBaseRelease(productSlug: string, version: string) {
  const key = versionKey(version);
  return releaseList.find((r) => r.product_slug === productSlug && versionKey(r.version) === key);
}

const officialNow = Math.floor(Date.now() / 1000);
const officialIds = new Set(releaseList.map((r) => r.id));

const officialPath = path.join(SITE_ROOT, "windows-official.json");
if (statSync(officialPath, { throwIfNoEntry: false })) {
  const payload = readJson<OfficialWindowsPayload>(officialPath);
  for (const item of payload.items ?? []) {
    if (!item.id || !item.product || !item.version || !item.url) continue;
    if (item.expires_at && item.expires_at <= officialNow + 1800) continue;
    if (officialIds.has(item.id)) continue;
    const product = productList.find((p) => p.slug === item.product);
    if (!product) continue;
    const base = officialBaseRelease(item.product, item.version);
    const fetchedAt = item.fetched_at
      ? new Date(item.fetched_at * 1000).toISOString()
      : new Date().toISOString();
    releaseList.push({
      id: item.id,
      product_slug: item.product,
      version: base?.version ?? item.version,
      build: item.build ?? base?.build ?? "",
      channel: (item.channel ?? base?.channel ?? "GAC") as Channel,
      codename: base?.codename ?? null,
      edition: item.edition,
      language: item.language,
      language_name: item.language_name,
      arch: item.arch,
      filename: item.filename ?? "",
      size_bytes: typeof item.size_bytes === "number" ? item.size_bytes : 0,
      sha256: item.sha256 ? item.sha256.toLowerCase() : null,
      sha512: null,
      sha1: null,
      release_date: base?.release_date ?? "",
      eol: base?.eol ?? null,
      support_status: base?.support_status ?? "supported",
      latest: Boolean(base?.latest),
      official_url: item.fallback_url ?? product.official_url,
      notes:
        item.signature === "static"
          ? item.sha256
            ? `微软官方评估版 ISO 静态直链；微软评估中心未公布官方 SHA-256，校验码为站长按文件名与大小核对后登记（${item.sha256_source ?? "第三方文件索引"}），下载后请结合微软数字签名复核`
            : "微软官方评估版 ISO 静态直链；微软未公布该镜像的 SHA256"
          : "微软官方 24h 签名直链；过期后请前往官方下载页重新获取",
      links: [],
    });
    linkList.push({
      id: `${item.id}-official`,
      release_id: item.id,
      provider: "official",
      url: item.url,
      access_code: null,
      link_type: "direct",
      status: "active",
      last_checked_at: fetchedAt,
      requires_signin: false,
      speed: "fast",
      note: item.signature === "static" ? "微软官方静态直链" : "微软官方签名直链（约 24 小时有效）",
    });
    officialIds.add(item.id);
  }
}

const hashesPath = path.join(SITE_ROOT, "windows-hashes.json");
if (statSync(hashesPath, { throwIfNoEntry: false })) {
  const payload = readJson<WindowsHashesPayload>(hashesPath);
  const fetchedAt = payload.fetched_at
    ? new Date(payload.fetched_at * 1000).toISOString()
    : new Date().toISOString();
  const langName: Record<string, string> = { "zh-CN": "简体中文", "en-US": "英语（美国）" };

  const addHashRelease = (item: {
    id: string;
    product: "windows-11" | "windows-10";
    version: string;
    build: string;
    edition: string;
    language: "zh-CN" | "en-US";
    arch: "x64" | "x86" | "arm64";
    sha256: string | undefined;
    pageUrl: string;
  }) => {
    if (!item.sha256 || officialIds.has(item.id)) return;
    const product = productList.find((p) => p.slug === item.product);
    if (!product) return;
    const base = officialBaseRelease(item.product, item.version);
    releaseList.push({
      id: item.id,
      product_slug: item.product,
      version: base?.version ?? item.version,
      build: base?.build || item.build,
      channel: (base?.channel ?? "GAC") as Channel,
      codename: base?.codename ?? null,
      edition: item.edition,
      language: item.language,
      language_name: langName[item.language],
      arch: item.arch,
      filename: "",
      size_bytes: 0,
      sha256: item.sha256.toLowerCase(),
      sha512: null,
      sha1: null,
      release_date: base?.release_date ?? "",
      eol: base?.eol ?? null,
      support_status: base?.support_status ?? "supported",
      latest: Boolean(base?.latest),
      official_url: item.pageUrl,
      notes: "微软官方页面已公布 SHA256；未公布 ISO 大小，ISO 直链需前往官方下载页获取",
      links: [],
    });
    linkList.push({
      id: `${item.id}-page`,
      release_id: item.id,
      provider: "official",
      url: item.pageUrl,
      access_code: null,
      link_type: "share",
      status: "active",
      last_checked_at: fetchedAt,
      requires_signin: false,
      speed: "fast",
      note: "微软官方下载页（ISO 直链需在页面选择后获取）",
    });
    officialIds.add(item.id);
  };

  const win11Pages = {
    x64: { "zh-CN": "https://www.microsoft.com/zh-cn/software-download/windows11", "en-US": "https://www.microsoft.com/en-us/software-download/windows11" },
    arm64: { "zh-CN": "https://www.microsoft.com/zh-cn/software-download/windows11arm64", "en-US": "https://www.microsoft.com/en-us/software-download/windows11arm64" },
  };
  const win10Pages = {
    "zh-CN": "https://www.microsoft.com/zh-cn/software-download/windows10ISO",
    "en-US": "https://www.microsoft.com/en-us/software-download/windows10ISO",
  };

  for (const arch of ["x64", "arm64"] as const) {
    for (const lang of ["zh-CN", "en-US"] as const) {
      const key = lang === "zh-CN" ? "chinese simplified" : "english";
      addHashRelease({
        id: `win11-26h2-${arch}-${lang.toLowerCase()}`,
        product: "windows-11",
        version: "26H2",
        build: "26300.9457",
        edition: "多版本 ISO（消费者版）",
        language: lang,
        arch,
        sha256: payload.win11?.[arch]?.[key],
        pageUrl: win11Pages[arch][lang],
      });
    }
    const china = payload.win11?.china?.[arch];
    if (china?.home) {
      addHashRelease({
        id: `win11-26h2-${arch}-zh-cn-home-china`,
        product: "windows-11",
        version: "26H2",
        build: "26300.9457",
        edition: "家庭版（仅限中国）",
        language: "zh-CN",
        arch,
        sha256: china.home,
        pageUrl: win11Pages[arch]["zh-CN"],
      });
    }
    if (china?.pro) {
      addHashRelease({
        id: `win11-26h2-${arch}-zh-cn-pro-china`,
        product: "windows-11",
        version: "26H2",
        build: "26300.9457",
        edition: "专业中文版（仅限中国）",
        language: "zh-CN",
        arch,
        sha256: china.pro,
        pageUrl: win11Pages[arch]["zh-CN"],
      });
    }
  }

  for (const arch of ["x64", "x86"] as const) {
    for (const lang of ["zh-CN", "en-US"] as const) {
      const key = lang === "zh-CN" ? "chinese simplified" : "english";
      addHashRelease({
        id: `win10-22h2-${arch}-${lang.toLowerCase()}`,
        product: "windows-10",
        version: "22H2",
        build: "19045",
        edition: "多版本 ISO（消费者版）",
        language: lang,
        arch,
        sha256: payload.win10?.[arch]?.[key],
        pageUrl: win10Pages[lang],
      });
    }
  }
}

// ---------------------------------------------------------------------------
// 微软官方 Office Deployment Tool（ODT）直链元数据
// scripts/fetch_office_official.py 每次刷新微软下载页上的 ODT 直链、版本、
// 大小与 SHA-256；这里把它挂到所有 Office 变体上，避免保存会失效的死链。
// ---------------------------------------------------------------------------
type OfficeOfficialPayload = {
  source?: string;
  fetched_at?: string;
  odt?: {
    name?: string;
    version?: string;
    filename?: string;
    url?: string;
    size_bytes?: number;
    sha256?: string;
    date_published?: string;
  };
};

export type OfficeOdtMeta = {
  version: string;
  filename: string;
  url: string;
  size_bytes: number;
  sha256: string;
};

let officeOdtMeta: OfficeOdtMeta | null = null;

const officeOfficialPath = path.join(SITE_ROOT, "office-official.json");
if (statSync(officeOfficialPath, { throwIfNoEntry: false })) {
  const payload = readJson<OfficeOfficialPayload>(officeOfficialPath);
  const odt = payload.odt;
  const url = odt?.url ?? "";
  if (
    statSync(officeOfficialPath, { throwIfNoEntry: false }) &&
    /^https:\/\/download\.microsoft\.com\/.+\.exe$/i.test(url) &&
    odt?.filename
  ) {
    const fetchedAt = payload.fetched_at ?? new Date().toISOString();
    const sha256 = odt.sha256 && /^[a-f0-9]{64}$/i.test(odt.sha256) ? odt.sha256.toLowerCase() : null;
    if (sha256 && typeof odt.size_bytes === "number" && odt.size_bytes > 0) {
      officeOdtMeta = {
        version: odt.version ?? "",
        filename: odt.filename,
        url,
        size_bytes: odt.size_bytes,
        sha256,
      };
    }
    const officeSlugs = new Set(productList.filter((p) => p.family === "office").map((p) => p.slug));
    for (const release of releaseList) {
      if (!officeSlugs.has(release.product_slug)) continue;
      release.filename = odt.filename;
      release.size_bytes =
        typeof odt.size_bytes === "number" && odt.size_bytes > 0 ? odt.size_bytes : release.size_bytes;
      if (sha256) release.sha256 = sha256;
      release.official_url = url;
      release.notes =
        "官方 ODT 部署工具直链：用微软官方配置工具或 Product ID 生成 configuration.xml，运行 setup.exe /configure 后由微软 CDN 自动下载并安装对应版本；微软不提供公开的 Office 完整 ISO 直链。";
      if (!linkList.some((l) => l.release_id === release.id && l.provider === "official" && l.url === url)) {
        linkList.push({
          id: `${release.id}-odt-official`,
          release_id: release.id,
          provider: "official",
          url,
          access_code: null,
          link_type: "direct",
          status: "active",
          last_checked_at: fetchedAt,
          requires_signin: false,
          speed: "fast",
          note: `微软官方 ODT 直链${odt.version ? ` · v${odt.version}` : ""} · 每次刷新自动更新`,
        });
      }
    }
  }
}

export function getOfficeOdtMeta(): OfficeOdtMeta | null {
  return officeOdtMeta;
}

// ---------------------------------------------------------------------------
// 手动添加的下载来源（data/site/manual-links.json）
// 独立文件保存，自动抓取脚本永远不会改写它；按产品 / 版本精确匹配，
// edition / language / arch 可选，用来把网盘或自定义镜像挂到指定变体上。
// ---------------------------------------------------------------------------
type ManualLinkEntry = {
  product?: string;
  version?: string;
  edition?: string;
  language?: string;
  arch?: string;
  provider?: string;
  url?: string;
  access_code?: string | null;
  link_type?: "share" | "direct" | "magnet" | "ed2k" | "torrent";
  status?: "active" | "dead" | "unchecked";
  requires_signin?: boolean;
  speed?: "fast" | "medium" | "slow";
  note?: string;
  last_checked_at?: string | null;
};

const manualLinksPath = path.join(SITE_ROOT, "manual-links.json");
if (statSync(manualLinksPath, { throwIfNoEntry: false })) {
  const rawManual = readJson<{ links?: ManualLinkEntry[] } | ManualLinkEntry[]>(manualLinksPath);
  const manualEntries = Array.isArray(rawManual) ? rawManual : rawManual.links ?? [];
  const manualIds = new Set(linkList.map((l) => l.id));
  manualEntries.forEach((entry, index) => {
    if (!entry || !entry.product || !entry.version || !entry.provider || !entry.url) return;
    const linkType = entry.link_type ?? "share";
    if (linkType === "ed2k") {
      if (!/^ed2k:\/\//i.test(entry.url)) return;
    } else if (linkType === "magnet") {
      if (!/^magnet:\?/i.test(entry.url)) return;
    } else if (!/^https?:\/\//i.test(entry.url)) {
      return;
    }
    const status = entry.status ?? "active";
    if (status !== "active" && status !== "dead" && status !== "unchecked") return;
    const wantedVersion = versionKey(entry.version);
    const matches = releaseList.filter(
      (r) =>
        r.product_slug === entry.product &&
        versionKey(r.version) === wantedVersion &&
        (!entry.edition || r.edition === entry.edition) &&
        (!entry.language || r.language.toLowerCase() === entry.language.toLowerCase()) &&
        (!entry.arch || r.arch.toLowerCase() === entry.arch.toLowerCase()),
    );
    matches.forEach((release, matchIndex) => {
      let id = `manual-${index + 1}-${matchIndex + 1}-${entry.provider}`;
      while (manualIds.has(id)) id = `${id}-x`;
      manualIds.add(id);
      linkList.push({
        id,
        release_id: release.id,
        provider: entry.provider!,
        url: entry.url!,
        access_code: entry.access_code ?? null,
        link_type: linkType,
        status,
        last_checked_at: entry.last_checked_at ?? null,
        requires_signin: Boolean(entry.requires_signin),
        ...(entry.speed ? { speed: entry.speed } : {}),
        note: entry.note ?? "手动添加",
      });
    });
  });
}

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
export const products = productList.filter(
  (product) => product.kind === "tool" || releases.some((release) => release.product_slug === product.slug),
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

/**
 * 单个 release 的加密下载分片文件名（不含扩展名）。
 * token 由 release id + 全部下载 URL 派生：数据刷新后文件名同步变化，避免浏览器拿到旧缓存。
 */
export function getReleaseVaultToken(releaseId: string): string {
  const urls = (linksByRelease[releaseId] ?? []).map((link) => link.url);
  return vaultTokenForRelease(releaseId, urls);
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
  const list = products.filter((p) => p.family === family);
  if (family === "linux") {
    return list
      .slice()
      .sort((a, b) =>
        a.name.localeCompare(b.name, "en", { numeric: true, sensitivity: "base" }),
      );
  }
  return list;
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

/**
 * 中文版本类型不能直接放进路由段：Next 静态导出在 dev 校验 generateStaticParams 时，
 * 百分号编码的中文段会被判定为“缺少 param”而抛 500。这里统一映射为稳定的 ASCII 别名；
 * 其他中文取值再用短哈希兜底，保证所有详情路由段都是纯 ASCII。
 */
const ROUTE_SLUG_ALIASES: Record<string, string> = {
  "专业增强版（零售）": "proplus-retail",
  "专业增强版（批量授权）": "proplus-volume",
  "标准版（批量授权）": "standard-volume",
};

/** 版本名转 URL 段：25H2 → 25h2，24.04.5 LTS → 24.04.5-lts */
export function routeSlug(value: string): string {
  const alias = ROUTE_SLUG_ALIASES[value];
  if (alias) return alias;
  const ascii = value
    .toLowerCase()
    .replace(/[()]/g, " ")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (ascii) return ascii;
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `x-${(hash >>> 0).toString(36)}`;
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

/** 产品页逐级路径：版本 → 版本类型 → 语言 → 架构 → 详情，与面包屑一一对应 */
export function releaseVersionPath(release: Release): string {
  const r = releaseRoute(release);
  return [r.family, r.product, r.version].join("/");
}

export function releaseEditionPath(release: Release): string {
  const r = releaseRoute(release);
  return [r.family, r.product, r.version, r.edition].join("/");
}

export function releaseLanguagePath(release: Release): string {
  const r = releaseRoute(release);
  return [r.family, r.product, r.version, r.edition, r.language].join("/");
}

function productVersionReleases(productSlug: string, version: string): Release[] {
  const key = safeDecodeSegment(version).toLowerCase();
  return releases.filter(
    (release) => release.product_slug === productSlug && routeSlug(release.version) === key,
  );
}

export function findReleasesByVersionRoute(productSlug: string, version: string): Release[] {
  return productVersionReleases(productSlug, version);
}

export function findReleasesByEditionRoute(
  productSlug: string,
  version: string,
  edition: string,
): Release[] {
  const key = safeDecodeSegment(edition).toLowerCase();
  return productVersionReleases(productSlug, version).filter(
    (release) => routeSlug(release.edition) === key,
  );
}

export function findReleasesByLanguageRoute(
  productSlug: string,
  version: string,
  edition: string,
  language: string,
): Release[] {
  const key = safeDecodeSegment(language).toLowerCase();
  return findReleasesByEditionRoute(productSlug, version, edition).filter(
    (release) => release.language.toLowerCase() === key,
  );
}

export function productPath(slug: string): string {
  const product = getProduct(slug);
  return product ? `${product.family}/${slug}` : slug;
}

export function familyPath(family: Family): string {
  return family;
}

function safeDecodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function routeKey(route: ReleaseRoute): string {
  // 静态导出会把中文版本类型（如「专业增强版（批量授权）」）以百分号编码传给页面参数，
  // 统一解码后再与 releaseRoute() 生成的原始 key 比较。
  return [
    route.family,
    route.product,
    route.version,
    safeDecodeSegment(route.edition),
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
      meta: formatBytes(release.size_bytes),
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
        product.kind === "tool"
          ? locale === "cn"
            ? "工具"
            : "Tool"
          : locale === "cn"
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
    name: overlay?.name ?? product.name,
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
