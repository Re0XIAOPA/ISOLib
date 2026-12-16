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
        ? "ISOLib 是什么、收录哪些系统、镜像是否可靠、ISO 怎么装系统、为什么要校验，常见问题一次说清。"
        : "What ISOLib is, which systems are listed, whether the images are reliable and how to install from an ISO.",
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
