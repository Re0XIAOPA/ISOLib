import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";

/**
 * 全站开放抓取：页面全部是构建期静态 HTML，不需要 JS 也能读到内容。
 * 只挡掉 Next 的构建产物目录 / 接口路径，避免爬虫把 chunk 当内容页收录。
 * 各家爬虫单独列一条，是为了明确声明允许抓取（部分站长平台会据此判断）。
 */
export default function robots(): MetadataRoute.Robots {
  const disallow = ["/_next/", "/api/"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      { userAgent: "Baiduspider", allow: "/", disallow },
      { userAgent: "Baiduspider-render", allow: "/", disallow },
      { userAgent: "Googlebot", allow: "/", disallow },
      { userAgent: "Bingbot", allow: "/", disallow },
      { userAgent: "Sogou web spider", allow: "/", disallow },
      { userAgent: "360Spider", allow: "/", disallow },
      { userAgent: "YisouSpider", allow: "/", disallow },
      { userAgent: "YandexBot", allow: "/", disallow },
    ],
    sitemap: `${SITE.url}/sitemap.xml`,
    // 百度 / Yandex 的 Host 指令只认纯域名，不带协议头
    host: new URL(SITE.url).host,
  };
}
