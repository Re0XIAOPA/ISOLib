import type { Metadata } from "next";
import { faqItems } from "@/lib/data";
import { isLocale, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { FaqList } from "@/components/faq-list";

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
    title: "FAQ",
    description:
      locale === "cn"
        ? "ISOLib 收录哪些系统与工具？官方直链、镜像站、网盘、iTellYou 与 P2P 有何区别？如何校验、查看巡检状态或获取 Office 与激活工具？本站功能与常见疑问一次说清。"
        : "What systems and tools ISOLib lists, how official links, mirrors, cloud drives, iTellYou and P2P differ, how to verify files, read the status page and get Office or activation tools.",
    alternates: {
      canonical: `/${locale}/faq`,
      languages: { "zh-CN": "/cn/faq", en: "/en/faq" },
    },
  };
}

export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.q[locale],
      acceptedAnswer: { "@type": "Answer", text: item.a[locale] },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ContentPage title={dict.faq.title} lead={dict.faq.lead}>
        <FaqList items={faqItems} locale={locale} />
      </ContentPage>
    </>
  );
}
