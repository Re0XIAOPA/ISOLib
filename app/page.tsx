import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { HomeScreen } from "@/components/home-screen";
import { TopBar } from "@/components/top-bar";
import { SiteFooter } from "@/components/site-footer";

const title = `${SITE.name} · 系统镜像索引，几步拿到下载链接`;

export const metadata: Metadata = {
  title: { absolute: title },
  description:
    "ISOLib 收录 Windows、Linux 与 Office 的官方镜像信息与多网盘分享链接：选系统、选版本、比对 SHA-256，再挑自己已开通的来源。只做索引，不托管镜像文件。",
  alternates: {
    canonical: "/",
    languages: { "zh-CN": "/", en: "/en/", "x-default": "/" },
  },
  openGraph: {
    type: "website",
    locale: "zh_CN",
    url: `${SITE.url}/`,
    siteName: SITE.name,
    title,
  },
};

/** 根路径直接就是中文首页，不再 302 到 /cn，/cn 仍作为显式中文入口保留 */
export default function RootHomePage() {
  return (
    <>
      <TopBar locale="cn" />
      <main>
        <HomeScreen locale="cn" />
      </main>
      <SiteFooter locale="cn" />
    </>
  );
}