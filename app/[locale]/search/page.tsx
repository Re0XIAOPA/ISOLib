import type { Metadata } from "next";
import { buildSearchIndex, getStats } from "@/lib/data";
import { isLocale, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { SearchClient } from "@/components/search-client";
import { SITE } from "@/lib/site";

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
  return {
    title: locale === "cn" ? "搜索镜像" : "Search",
    description:
      locale === "cn"
        ? `在 ${SITE.name} 中搜索 Windows、Linux、Office 镜像，支持按系统名、版本号、语言、文件名与哈希检索。`
        : `Search Windows, Linux and Office images on ${SITE.name} by system, version, language, file name or hash.`,
    alternates: {
      canonical: `/${locale}/search/`,
      languages: { "zh-CN": "/cn/search/", en: "/en/search/" },
    },
  };
}

export default async function SearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const stats = getStats();

  return (
    <ContentPage
      title={dict.search.title}
      lead={dict.search.lead(stats.releases, stats.links)}
    >
      <SearchClient entries={buildSearchIndex(locale)} locale={locale} />
    </ContentPage>
  );
}
