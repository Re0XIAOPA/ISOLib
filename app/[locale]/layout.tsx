import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { htmlLang, isLocale, LOCALES, openGraphLocale, type Locale } from "@/lib/i18n";
import { TopBar } from "@/components/top-bar";
import { SiteFooter } from "@/components/site-footer";

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "cn";

  const title =
    l === "cn"
      ? `${SITE.name} · 系统镜像索引，几步拿到下载链接`
      : `${SITE.name} · ISO index, download an operating system in a few clicks`;
  const description =
    l === "cn"
      ? "ISOLib 收录可下载系统镜像的官方信息、校验码与多网盘分享链接：选系统、选版本、比对校验码，再挑自己已开通的来源。只做索引，不托管镜像文件。"
      : "ISOLib indexes downloadable system images with checksums and multiple cloud-drive mirrors. Pick a system, pick a version, compare the checksum and choose a source you already have. Index only, no file hosting.";

  return {
    metadataBase: new URL(SITE.url),
    title: { default: title, template: `%s · ${SITE.name}` },
    description,
    applicationName: SITE.name,
    alternates: {
      canonical: l === "cn" ? "/" : `/${l}`,
      languages: { "zh-CN": "/", en: "/en", "x-default": "/" },
    },
    openGraph: {
      type: "website",
      locale: openGraphLocale[l],
      url: `${SITE.url}/${l}/`,
      siteName: SITE.name,
      title,
      description,
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: SITE.fullName }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image.png"],
    },
    icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
    other: { "content-language": htmlLang[l] },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const l: Locale = isLocale(locale) ? locale : "cn";

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: `document.documentElement.lang=${JSON.stringify(htmlLang[l])}` }}
      />
      <TopBar locale={l} />
      <main>{children}</main>
      <SiteFooter locale={l} />
    </>
  );
}
