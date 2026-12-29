import { SITE } from "./site";
import { absoluteUrl } from "./utils";
import { localeHref, type Locale } from "./i18n";

/** 面包屑结构化数据：给搜索引擎明确目录层级，利于出富摘要 */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** 中英互指 + x-default，页面 alternates 与 sitemap 共用同一套 */
export function languageAlternates(path: string) {
  return {
    "zh-CN": localeHref("cn", path),
    en: localeHref("en", path),
    "x-default": localeHref("cn", path),
  };
}

export const OG_IMAGE = {
  url: `${SITE.url}/og-image.png`,
  width: 1200,
  height: 630,
  alt: "ISOLib · 系统镜像索引 / ISO index",
};

export function ogImages() {
  return [{ url: OG_IMAGE.url, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: OG_IMAGE.alt }];
}

export type { Locale };
