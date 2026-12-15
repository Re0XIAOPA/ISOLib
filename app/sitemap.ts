import type { MetadataRoute } from "next";
import { families, products, releases } from "@/lib/data";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE.url;
  const updated = new Date(`${SITE.updatedAt}T00:00:00+08:00`);

  return [
    {
      url: `${base}/`,
      lastModified: updated,
      changeFrequency: "daily",
      priority: 1,
    },
    ...families.map((f) => ({
      url: `${base}/browse/${f.id}/`,
      lastModified: updated,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...products.map((p) => ({
      url: `${base}/product/${p.slug}/`,
      lastModified: updated,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...releases.map((r) => ({
      url: `${base}/release/${r.id}/`,
      lastModified: new Date(`${r.release_date}T00:00:00+08:00`),
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    {
      url: `${base}/wizard/`,
      lastModified: updated,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${base}/search/`,
      lastModified: updated,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${base}/status/`,
      lastModified: updated,
      changeFrequency: "weekly",
      priority: 0.5,
    },
    {
      url: `${base}/about/`,
      lastModified: updated,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];
}
