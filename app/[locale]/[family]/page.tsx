import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  families,
  formatBytes,
  getLatestRelease,
  getOfficeOdtMeta,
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

export const dynamicParams = false;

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
  const officeOdt = familyId === "office" ? getOfficeOdtMeta() : null;

  return (
    <>
      <PageHero
        icon={<FamilyIcon family={familyId} className="size-16 text-amethyst-500" />}
        lines={[{ text: meta.label }]}
        subtitle={
          <>
            {meta.zh} · {dict.flow.hint2(list.length)}
            <br />
            {meta.desc}
          </>
        }
      />

      <div className="container-narrow pb-16 pt-10">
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
          {familyId === "office" ? (
            <div className="rounded-2xl border border-amethyst-200 bg-amethyst-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink-900">
                    {locale === "cn" ? "微软官方 Office 部署工具（ODT）" : "Official Microsoft Office Deployment Tool (ODT)"}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-600">
                    {locale === "cn"
                      ? "微软不提供公开的 Office 完整 ISO 直链；用官方 ODT 从微软 CDN 自动下载安装包。直链与 SHA-256 每 12 小时自动刷新。"
                      : "Microsoft publishes no public full-ISO links for Office; official ODT pulls the payload from Microsoft's CDN. Direct link and SHA-256 refresh every 12 hours."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {officeOdt ? (
                    <a
                      href={officeOdt.url}
                      className="inline-flex items-center rounded-full bg-amethyst-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amethyst-600"
                    >
                      {locale === "cn" ? "直接下载 ODT" : "Direct download ODT"} · v{officeOdt.version} ·{" "}
                      {(officeOdt.size_bytes / 1048576).toFixed(1)} MB
                    </a>
                  ) : null}
                  <Link
                    href={localeHref(locale, "office-tools")}
                    className="inline-flex items-center rounded-full border border-amethyst-200 bg-white px-3.5 py-2 text-xs font-semibold text-amethyst-700 hover:bg-amethyst-50"
                  >
                    {locale === "cn" ? "配置生成与历史校验 →" : "Config builder & legacy hashes →"}
                  </Link>
                </div>
              </div>
            </div>
          ) : null}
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
                <span className="min-w-0 flex-1 truncate font-semibold">{local.name}</span>
                <span className="shrink-0 text-right text-[0.8125rem] text-ink-400">
                  {latest ? `${versionLabel(locale, latest.version)} · ${formatBytes(latest.size_bytes)}` : ""}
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
                className="rounded-full border-[1.5px] border-amethyst-200 px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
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
