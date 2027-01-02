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
import { getTool, getToolPublicData } from "@/lib/tools";
import { isToolRetired } from "@/lib/tool-status";
import { PageHero } from "@/components/page-hero";
import { FamilyIcon } from "@/components/family-icon";
import { ProductMark } from "@/components/product-icon";
import { StatusBadge, toolStatusTone } from "@/components/status-badge";
import { absoluteUrl } from "@/lib/utils";
import { breadcrumbJsonLd, ogImages } from "@/lib/seo";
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
    title:
      family === "activation"
        ? locale === "cn"
          ? "激活工具下载与使用步骤"
          : "Activation tools"
        : locale === "cn"
          ? `${meta.label} 镜像`
          : `${meta.label} ISOs`,
    description:
      family === "activation"
        ? locale === "cn"
          ? `${meta.desc} 当前收录 ${count} 个工具，点击即可查看最新版本、下载来源与使用步骤。`
          : `${meta.desc} ${count} tools with latest versions, download sources and usage steps.`
        : locale === "cn"
          ? `${meta.desc} 当前收录 ${count} 个系统，逐级进入版本、语言与架构即可获取下载链接。`
          : `${meta.desc} ${count} systems, with versions, languages and architectures one level down.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: { url: absoluteUrl(localeHref(locale, path)), images: ogImages() },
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

      <div className="container-detail pb-16 pt-10">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              breadcrumbJsonLd([
                { name: dict.common.home, path: localeHref(locale) },
                { name: meta.label, path: localeHref(locale, familyId) },
              ]),
            ),
          }}
        />
        <nav
          className="mb-6 flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{meta.label}</span>
        </nav>

        <div className="mx-auto w-full max-w-[576px]">
          <div className="w-full space-y-2.5">
            {list.map((product) => {
            const local = localizedProduct(product, locale);
            const latest = getLatestRelease(product.slug);
            const toolRaw = product.kind === "tool" ? getTool(product.slug) : undefined;
            const tool = toolRaw ? getToolPublicData(toolRaw, locale) : null;
            return (
              <Link
                key={product.slug}
                href={localeHref(locale, productPath(product.slug))}
                className="option-pill"
              >
                <ProductMark slug={product.slug} family={product.family} className="size-10" />
                <span className="min-w-0 flex-1 truncate font-semibold">{local.name}</span>
                {tool ? (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <StatusBadge tone={toolStatusTone(tool.status)} dot>
                      {tool.statusLabel}
                    </StatusBadge>
                    {!isToolRetired(tool.status) && tool.version && tool.version !== "—" ? (
                      <span className="text-[0.8125rem] text-ink-400">{tool.version}</span>
                    ) : null}
                  </span>
                ) : (
                  <span className="shrink-0 text-right text-[0.8125rem] text-ink-400">
                    {latest ? `${versionLabel(locale, latest.version)} · ${formatBytes(latest.size_bytes)}` : ""}
                  </span>
                )}
              </Link>
            );
          })}
          </div>

          {familyId === "activation" ? (
            <p className="mt-6 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-xs leading-5 text-violet-800">
              {locale === "cn"
                ? "本分类收录的是激活脚本与可执行工具，不是系统 ISO 镜像；请只从官方仓库或作者渠道获取，并遵守相应软件许可协议。"
                : "This family lists activation scripts and utilities, not system ISOs. Get them only from official repositories or the author's channels, and comply with the relevant software licences."}
            </p>
          ) : null}
          {familyId === "office" ? (
            <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
              {locale === "cn"
                ? "Office 2007 / 2010 / 2013 的官方下载通道已停止分发，本站不提供第三方镜像与直链；如需核验历史原版文件，请以你合法持有渠道附带的原始 SHA-1 为准。"
                : "Microsoft no longer distributes Office 2007 / 2010 / 2013. No third-party mirrors or direct links are listed here; verify any file you lawfully hold against its original SHA-1 from the source."}
            </p>
          ) : null}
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
      </div>
    </>
  );
}
