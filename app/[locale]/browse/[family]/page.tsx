import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileText, Terminal } from "lucide-react";
import {
  families,
  formatBytes,
  getLatestRelease,
  getProductsByFamily,
  localizedProduct,
} from "@/lib/data";
import { familyText, isLocale, localeHref, t, versionLabel, type Locale } from "@/lib/i18n";
import { PageHero } from "@/components/page-hero";
import { WindowsMark } from "@/components/logo";
import { absoluteUrl } from "@/lib/utils";
import type { Family } from "@/lib/types";

function FamilyIcon({ id, className }: { id: string; className?: string }) {
  if (id === "windows") return <WindowsMark className={className} />;
  if (id === "linux") return <Terminal className={className} strokeWidth={1.8} />;
  return <FileText className={className} strokeWidth={1.8} />;
}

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
  const label = familyText[locale][family as Family]?.label ?? family;
  const count = getProductsByFamily(family as Family).length;

  return {
    title: locale === "cn" ? `${label} 镜像` : `${label} ISOs`,
    description:
      locale === "cn"
        ? `${label} 下共 ${count} 个产品，收录官方 ISO 与多网盘下载链接，附 SHA-256 校验码。`
        : `${count} ${label} products with official ISOs, cloud-drive mirrors and SHA-256 checksums.`,
    alternates: {
      canonical: `/${locale}/browse/${family}/`,
      languages: { "zh-CN": `/cn/browse/${family}/`, en: `/en/browse/${family}/` },
    },
    openGraph: { url: absoluteUrl(`/${locale}/browse/${family}/`) },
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
  const list = getProductsByFamily(familyId);
  const meta = familyText[locale][familyId];

  return (
    <>
      <PageHero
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

        <div className="mx-auto w-full max-w-[880px] space-y-2.5">
          {list.map((product) => {
            const local = localizedProduct(product, locale);
            const latest = getLatestRelease(product.slug);
            return (
              <Link
                key={product.slug}
                href={localeHref(locale, `product/${product.slug}/`)}
                className="option-pill"
              >
                <span className="option-radio" />
                <FamilyIcon id={product.family} className="size-5 text-amethyst-500" />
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
                href={localeHref(locale, `browse/${f.id}/`)}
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
