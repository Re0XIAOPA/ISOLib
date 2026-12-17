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

function url(locale: (typeof LOCALES)[number], path: string) {
  if (!path) return locale === "cn" ? `${base}/` : `${base}/en`;
  return `${base}/${locale}/${path}`;
}

function alternates(path: string) {
  return { languages: { "zh-CN": url("cn", path), en: url("en", path) } };
}

export default function sitemap(): MetadataRoute.Sitemap {
  const updated = new Date(`${SITE.updatedAt}T00:00:00+08:00`);
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${base}/`,
      lastModified: updated,
      changeFrequency: "daily",
      priority: 1,
      alternates: alternates(""),
    },
    {
      url: `${base}/en`,
      lastModified: updated,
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
        lastModified: updated,
        changeFrequency: "weekly",
        priority: 0.9,
        alternates: alternates(path),
      });
    }

    for (const product of products) {
      const path = productPath(product.slug);
      entries.push({
        url: url(locale, path),
        lastModified: updated,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: alternates(path),
      });
    }

    const seenVersion = new Set<string>();
    const seenEdition = new Set<string>();
    const seenLanguage = new Set<string>();
    for (const release of releases) {
      const versionPath = releaseVersionPath(release);
      if (!seenVersion.has(versionPath)) {
        seenVersion.add(versionPath);
        entries.push({
          url: url(locale, versionPath),
          lastModified: updated,
          changeFrequency: "weekly",
          priority: 0.7,
          alternates: alternates(versionPath),
        });
      }
      const editionPath = releaseEditionPath(release);
      if (!seenEdition.has(editionPath)) {
        seenEdition.add(editionPath);
        entries.push({
          url: url(locale, editionPath),
          lastModified: updated,
          changeFrequency: "weekly",
          priority: 0.65,
          alternates: alternates(editionPath),
        });
      }
      const languagePath = releaseLanguagePath(release);
      if (!seenLanguage.has(languagePath)) {
        seenLanguage.add(languagePath);
        entries.push({
          url: url(locale, languagePath),
          lastModified: updated,
          changeFrequency: "weekly",
          priority: 0.6,
          alternates: alternates(languagePath),
        });
      }
    }

    for (const release of releases) {
      const path = releasePath(release);
      entries.push({
        url: url(locale, path),
        // 还没登记发布日期的条目（Windows 新骨架）不能直接 new Date("")，否则 sitemap 整个导出直接失败
        lastModified: release.release_date
          ? new Date(`${release.release_date}T00:00:00+08:00`)
          : updated,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: alternates(path),
      });
    }

    for (const item of extra) {
      entries.push({
        url: url(locale, item.path),
        lastModified: updated,
        changeFrequency: item.freq,
        priority: item.priority,
        alternates: alternates(item.path),
      });
    }
  }

  return entries;
}
