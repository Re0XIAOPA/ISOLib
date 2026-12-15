import type { MetadataRoute } from "next";
import { families, products, releases } from "@/lib/data";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

const LOCALES = ["cn", "en"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url;
  const updated = new Date(`${SITE.updatedAt}T00:00:00+08:00`);

  const extra: { path: string; priority: number; freq: "weekly" | "monthly" | "yearly" }[] = [
    { path: "status", priority: 0.5, freq: "weekly" },
    { path: "status/all", priority: 0.4, freq: "weekly" },
    { path: "about", priority: 0.3, freq: "yearly" },
    { path: "changelog", priority: 0.5, freq: "weekly" },
    { path: "faq", priority: 0.5, freq: "yearly" },
  ];

  // 中文首页的规范地址是根路径 /，其余中文页仍在 /cn/ 下
  const languages = (path: string) => ({
    languages: {
      "zh-CN": path ? `${base}/cn/${path}/` : `${base}/`,
      en: path ? `${base}/en/${path}/` : `${base}/en/`,
    },
  });

  const entries: MetadataRoute.Sitemap = [];

  for (const locale of LOCALES) {
    const root = locale === "cn" ? `${base}/` : `${base}/en/`;

    entries.push({ url: root, lastModified: updated, changeFrequency: "daily", priority: 1, alternates: languages("") });

    for (const family of families) {
      entries.push({
        url: `${base}/${locale}/browse/${family.id}/`,
        lastModified: updated,
        changeFrequency: "weekly",
        priority: 0.9,
        alternates: languages(`browse/${family.id}`),
      });
    }

    for (const product of products) {
      entries.push({
        url: `${base}/${locale}/product/${product.slug}/`,
        lastModified: updated,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: languages(`product/${product.slug}`),
      });
    }

    for (const release of releases) {
      entries.push({
        url: `${base}/${locale}/release/${release.id}/`,
        lastModified: new Date(`${release.release_date}T00:00:00+08:00`),
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: languages(`release/${release.id}`),
      });
    }

    for (const item of extra) {
      entries.push({
        url: `${base}/${locale}/${item.path}/`,
        lastModified: updated,
        changeFrequency: item.freq,
        priority: item.priority,
        alternates: languages(item.path),
      });
    }
  }

  return entries;
}
