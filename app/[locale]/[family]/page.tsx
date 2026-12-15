import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  families,
  formatBytes,
  getLatestRelease,
  getProductsByFamily,
  localizedProduct,
  productPath,
} from "@/lib/data";
import { familyText, isLocale, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { FamilyIcon } from "@/components/family-icon";
import { ProductMark } from "@/components/product-icon";
import { absoluteUrl } from "@/lib/utils";
import type { Family } from "@/lib/types";

export function generateStaticParams() {
  return ["cn", "en"].flatMap((locale) => families.map((f) => ({ locale, family: f.id })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; family: string }>;
}): Promise<Metadata> {
  const { locale: raw, family } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const meta = familyText[locale][family as Family];
  if (!meta) return {};
  const count = getProductsByFamily(family as Family).length;
  const path = family;

  return {
    title: locale === "cn" ? `${meta.label} 镜像` : `${meta.label} ISOs`,
    description:
      locale === "cn"
        ? `${meta.desc} 当前收录 ${count} 个系统，逐级进入版本、语言与架构即可获取下载链接。`
        : `${meta.desc} ${count} systems, with versions, languages and architectures one level down.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: { url: absoluteUrl(localeHref(locale, path)) },
  };
}

export default async function BrowsePage({
  params,
}: {
  params: Promise<{ locale: string; family: string }>;
}) {
  const { locale: raw, family } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const familyId = family as Family;
  if (!families.some((f) => f.id === familyId)) notFound();
  const list = getProductsByFamily(familyId);
  const meta = familyText[locale][familyId];

  return (
    <>
      <PageHero
        icon={<FamilyIcon family={familyId} className="size-20 text-amethyst-500" />}
        lines={[{ text: meta.label }]}
        subtitle={
          <>
            {meta.zh} · {dict.flow.hint2(list.length)}
            <br />
            {meta.desc}
          </>
        }
      />

      <div className="container-page pb-16 pt-10">
        <nav
          className="mb-6 flex flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{meta.label}</span>
        </nav>

        <div className="mx-auto w-full space-y-2.5">
          {list.map((product) => {
            const local = localizedProduct(product, locale);
            const latest = getLatestRelease(product.slug);
            return (
              <Link
                key={product.slug}
                href={localeHref(locale, productPath(product.slug))}
                className="option-pill"
              >
                <ProductMark slug={product.slug} family={product.family} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{local.name}</span>
                  <span className="mt-1 block truncate text-[0.875rem] text-[#94a3b8]">
                    {local.tagline}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[0.8125rem] text-ink-400">
                  {latest ? versionLabel(locale, latest.version) : ""}
                  <span className="mt-0.5 block text-[0.75rem]">
                    {latest ? `≈ ${formatBytes(latest.size_bytes)}` : ""}
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        <p className="mt-10 text-center text-[0.8125rem] text-ink-400">{dict.browse.otherFamilies}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {families
            .filter((f) => f.id !== familyId)
            .map((f) => (
              <Link
                key={f.id}
                href={localeHref(locale, f.id)}
                className="rounded-full border-[1.5px] border-[#b7d5f4] px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
              >
                {familyText[locale][f.id].label}
              </Link>
            ))}
        </div>

        <p className="mt-8 text-center text-[0.8125rem] text-ink-400">{dict.browse.tip}</p>
      </div>
    </>
  );
}
