import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { isLocale, type Locale } from "@/lib/i18n";
import { HomeScreen } from "@/components/home-screen";

export function generateStaticParams() {
  // 中文首页固定在 /；/cn 不再生成重复首页（生产环境由 _redirects 兜底）
  return [{ locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const title =
    locale === "cn"
      ? `${SITE.name} · 系统镜像索引，几步拿到下载链接`
      : `${SITE.name} · ISO index, download an operating system in a few clicks`;
  const description =
    locale === "cn"
      ? "ISOLib 收录 Windows、Linux 与 Office 的官方镜像信息与多网盘分享链接：选系统、选版本、比对 SHA-256，再挑自己已开通的来源。只做索引，不托管镜像文件。"
      : "ISOLib indexes official Windows, Linux and Office images with multiple cloud-drive mirrors. Pick a system, pick a version, compare SHA-256 and choose a source you already have. Index only, no file hosting.";

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: locale === "cn" ? "/" : "/en",
      languages: { "zh-CN": "/", en: "/en", "x-default": "/" },
    },
    openGraph: {
      type: "website",
      locale: locale === "cn" ? "zh_CN" : "en_US",
      url: `${SITE.url}${locale === "cn" ? "/" : "/en"}`,
      siteName: SITE.name,
      title,
      description,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  return <HomeScreen locale={locale} />;
}