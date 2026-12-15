import type { MetadataRoute } from "next";
import { families, familyPath, products, productPath, releasePath, releases } from "@/lib/data";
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

    for (const release of releases) {
      const path = releasePath(release);
      entries.push({
        url: url(locale, path),
        lastModified: new Date(`${release.release_date}T00:00:00+08:00`),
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
