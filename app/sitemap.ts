import type { MetadataRoute } from "next";
import {
  families,
  familyPath,
  products,
  productPath,
  releaseEditionPath,
  releaseLanguagePath,
  releasePath,
  releases,
  releaseVersionPath,
} from "@/lib/data";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

const LOCALES = ["cn", "en"] as const;
const base = SITE.url;

/** 构建时间：首页、关于、FAQ 这类没有数据日期的页面用它兜底 */
const BUILD_TIME = new Date();

function url(locale: (typeof LOCALES)[number], path: string) {
  if (!path) return locale === "cn" ? `${base}/` : `${base}/en`;
  return `${base}/${locale}/${path}`;
}

function alternates(path: string) {
  return { languages: { "zh-CN": url("cn", path), en: url("en", path) } };
}

/** 一串日期取最大；全无效时用构建时间，绝不 new Date("") 否则导出直接失败 */
function latest(...values: (string | null | undefined)[]): Date {
  let best = 0;
  for (const value of values) {
    if (!value) continue;
    const time = new Date(value.length <= 10 ? `${value}T00:00:00+08:00` : value).getTime();
    if (Number.isFinite(time) && time > best) best = time;
  }
  return best ? new Date(best) : BUILD_TIME;
}

function releaseStamp(release: (typeof releases)[number]): Date {
  return latest(release.release_date, ...release.links.map((link) => link.last_checked_at));
}

/** 产品页 / 家族页的 lastmod = 其下所有镜像里最新的那条数据时间 */
const stampByProduct = new Map<string, Date>();
const stampByFamily = new Map<string, Date>();
const familyOfProduct = new Map(products.map((product) => [product.slug, product.family]));
for (const release of releases) {
  const stamp = releaseStamp(release);
  const prevProduct = stampByProduct.get(release.product_slug);
  if (!prevProduct || stamp > prevProduct) stampByProduct.set(release.product_slug, stamp);
  const family = familyOfProduct.get(release.product_slug);
  if (!family) continue;
  const prevFamily = stampByFamily.get(family);
  if (!prevFamily || stamp > prevFamily) stampByFamily.set(family, stamp);
}

export default function sitemap(): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: BUILD_TIME,
      changeFrequency: "daily",
      priority: 1,
      alternates: alternates(""),
    },
    {
      url: `${base}/en`,
      lastModified: BUILD_TIME,
      changeFrequency: "daily",
      priority: 1,
      alternates: alternates(""),
    },
  ];

  const extra: { path: string; priority: number; freq: "weekly" | "monthly" | "yearly" }[] = [
    { path: "status", priority: 0.5, freq: "weekly" },
    { path: "status/all", priority: 0.4, freq: "weekly" },
    { path: "about", priority: 0.3, freq: "yearly" },
    { path: "changelog", priority: 0.5, freq: "weekly" },
    { path: "faq", priority: 0.5, freq: "yearly" },
  ];

  for (const locale of LOCALES) {
    for (const family of families) {
      const path = familyPath(family.id);
      entries.push({
        url: url(locale, path),
        lastModified: stampByFamily.get(family.id) ?? BUILD_TIME,
        changeFrequency: "weekly",
        priority: 0.9,
        alternates: alternates(path),
      });
    }

    for (const product of products) {
      const path = productPath(product.slug);
      entries.push({
        url: url(locale, path),
        lastModified: stampByProduct.get(product.slug) ?? BUILD_TIME,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: alternates(path),
      });
    }

    // 深页（版本 / 版本类型 / 语言）同一路径会在多条镜像里重复出现，取其中最新的一条
    const seenVersion = new Map<string, Date>();
    const seenEdition = new Map<string, Date>();
    const seenLanguage = new Map<string, Date>();
    for (const release of releases) {
      const stamp = releaseStamp(release);
      const versionPath = releaseVersionPath(release);
      const editionPath = releaseEditionPath(release);
      const languagePath = releaseLanguagePath(release);
      const bump = (map: Map<string, Date>, key: string) => {
        const prev = map.get(key);
        if (!prev || stamp > prev) map.set(key, stamp);
      };
      bump(seenVersion, versionPath);
      bump(seenEdition, editionPath);
      bump(seenLanguage, languagePath);
    }

    for (const [path, stamp] of seenVersion) {
      entries.push({
        url: url(locale, path),
        lastModified: stamp,
        changeFrequency: "weekly",
        priority: 0.7,
        alternates: alternates(path),
      });
    }
    for (const [path, stamp] of seenEdition) {
      entries.push({
        url: url(locale, path),
        lastModified: stamp,
        changeFrequency: "weekly",
        priority: 0.65,
        alternates: alternates(path),
      });
    }
    for (const [path, stamp] of seenLanguage) {
      entries.push({
        url: url(locale, path),
        lastModified: stamp,
        changeFrequency: "weekly",
        priority: 0.6,
        alternates: alternates(path),
      });
    }

    for (const release of releases) {
      const path = releasePath(release);
      entries.push({
        url: url(locale, path),
        // 还没登记发布日期的条目（Windows 新骨架）不能直接 new Date("")，否则 sitemap 整个导出直接失败
        lastModified: releaseStamp(release),
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: alternates(path),
      });
    }

    for (const item of extra) {
      entries.push({
        url: url(locale, item.path),
        lastModified: BUILD_TIME,
        changeFrequency: item.freq,
        priority: item.priority,
        alternates: alternates(item.path),
      });
    }
  }

  // 同一 URL 只留最近一次出现的那条
  const dedup = new Map<string, MetadataRoute.Sitemap[number]>();
  for (const entry of entries) {
    const prev = dedup.get(entry.url);
    if (!prev) {
      dedup.set(entry.url, entry);
      continue;
    }
    const prevTime = prev.lastModified ? new Date(prev.lastModified).getTime() : 0;
    const nextTime = entry.lastModified ? new Date(entry.lastModified).getTime() : 0;
    if (nextTime > prevTime) dedup.set(entry.url, entry);
  }

  return Array.from(dedup.values());
}
