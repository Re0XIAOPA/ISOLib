import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { OG_IMAGE, ogImages } from "@/lib/seo";
import { isLocale, type Locale } from "@/lib/i18n";
import { HomeScreen } from "@/components/home-screen";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "cn" }, { locale: "en" }];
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
      ? "ISOLib 收录可下载系统镜像的官方信息、校验码与多网盘分享链接：选系统、选版本、比对校验码，再挑自己已开通的来源。只做索引，不托管镜像文件。"
      : "ISOLib indexes downloadable system images with checksums and multiple cloud-drive mirrors. Pick a system, pick a version, compare the checksum and choose a source you already have. Index only, no file hosting.";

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
      images: ogImages(),
    },
    twitter: { card: "summary_large_image", title, description, images: [OG_IMAGE.url] },
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  return <HomeScreen locale={locale} />;
}
