import type { Metadata } from "next";
import Link from "next/link";
import { formatDate, getStats, lastCheckedAt } from "@/lib/data";
import { isLocale, localeHref, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { SITE } from "@/lib/site";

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
    title: locale === "cn" ? "关于与免责声明" : "About & disclaimer",
    description:
      locale === "cn"
        ? `${SITE.name} 是什么、镜像信息从哪里来、为什么不做文件托管，以及版权与免责说明。`
        : `What ${SITE.name} is, where the data comes from, why it does not host files, and the copyright disclaimer.`,
    alternates: {
      canonical: `/${locale}/about`,
      languages: { "zh-CN": "/cn/about", en: "/en/about" },
    },
  };
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const stats = getStats();
  const checked = lastCheckedAt();

  return (
    <ContentPage
      title={dict.about.title}
      lead={
        <>
          {dict.about.lead(stats.releases, stats.links, stats.products)}
          <br />
          {checked ? dict.about.lead2(formatDate(checked)) : dict.about.leadFallback}
        </>
      }
    >
      <div className="space-y-10">
        {dict.about.blocks.map((block, index) => (
          <section key={block.title} className="flex gap-5">
            <span className="mt-1 hidden size-9 shrink-0 place-items-center rounded-lg bg-amethyst-50 font-mono text-[0.75rem] text-amethyst-500 sm:grid">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-[1.0625rem] font-semibold text-amethyst-700">{block.title}</h2>
              <div className="mt-2 space-y-3 text-[0.9375rem] leading-7 text-ink-600">
                {block.paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>

      <p className="mt-12 text-center text-[0.8125rem] text-ink-400">
        <Link href={localeHref(locale)} className="text-amethyst-600 hover:underline">
          {dict.about.outroHome}
        </Link>
        {" · "}
        <Link href={localeHref(locale, "status")} className="text-amethyst-600 hover:underline">
          {dict.about.outroStatus}
        </Link>
      </p>
    </ContentPage>
  );
}
