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
      ? "ISOLib 收录 Windows、Linux 与 Office 的官方镜像信息与多网盘分享链接：选系统、选版本、比对 SHA-256，再挑自己已开通的来源。只做索引，不托管镜像文件。"
      : "ISOLib indexes official Windows, Linux and Office images with multiple cloud-drive mirrors. Pick a system, pick a version, compare SHA-256 and choose a source you already have. Index only, no file hosting.";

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
    },
    twitter: { card: "summary_large_image", title, description },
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
