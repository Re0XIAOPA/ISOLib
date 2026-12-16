import type { Metadata } from "next";
import { changelogEntries } from "@/lib/data";
import { isLocale, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { ChangelogTimeline } from "@/components/changelog-timeline";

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
  return {
    title: locale === "cn" ? "更新日志" : "Changelog",
    description:
      locale === "cn"
        ? "ISOLib 收录新镜像、补充链接与站点改动的记录。"
        : "Record of new images, added links and site changes on ISOLib.",
    alternates: {
      canonical: `/${locale}/changelog`,
      languages: { "zh-CN": "/cn/changelog", en: "/en/changelog" },
    },
  };
}

export default async function ChangelogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);

  return (
    <ContentPage title={dict.changelog.title} lead={dict.changelog.lead}>
      <ChangelogTimeline entries={changelogEntries} locale={locale} />
    </ContentPage>
  );
}
