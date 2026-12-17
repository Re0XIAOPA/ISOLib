import type { Metadata } from "next";
import Link from "next/link";
import { readFileSync } from "node:fs";
import path from "node:path";
import { ChevronRight, FileSpreadsheet, LockKeyhole, ShieldCheck } from "lucide-react";
import { isLocale, localeHref, type Locale } from "@/lib/i18n";
import type { OfficeDoc, OfficeOfficialDoc } from "@/lib/office-types";
import { PageHero } from "@/components/page-hero";
import { OfficeOdtBuilder } from "@/components/office-odt-builder";
import { OfficeLegacyTools } from "@/components/office-legacy-tools";
import { absoluteUrl } from "@/lib/utils";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "cn" }, { locale: "en" }];
}

function loadOfficeDoc(): OfficeDoc {
  return JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "site", "office.json"), "utf8"),
  ) as OfficeDoc;
}

function loadOfficeOfficial(): OfficeOfficialDoc {
  const file = path.join(process.cwd(), "data", "site", "office-official.json");
  try {
    return JSON.parse(readFileSync(file, "utf8")) as OfficeOfficialDoc;
  } catch {
    return {};
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const path = "office-tools";
  return {
    title:
      locale === "cn"
        ? "Office 部署工具与校验"
        : "Office deployment tools & verification",
    description:
      locale === "cn"
        ? "实时直链下载微软官方 ODT，生成 Office 2016–2024、Microsoft 365 及 Visio/Project 配置；Office 2007/2010/2013 历史元数据、校验值与纯本地文件哈希校验工具。"
        : "Direct official ODT download, configuration builder for Office 2016–2024, Microsoft 365, Visio and Project; legacy Office 2007/2010/2013 metadata and checksum archive plus a local file hash verifier.",
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: { url: absoluteUrl(localeHref(locale, path)) },
  };
}

export default async function OfficePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const doc = loadOfficeDoc();
  const official = loadOfficeOfficial();
  const tr = (cn: string, en: string) => (locale === "cn" ? cn : en);

  return (
    <>
      <PageHero
        icon={<FileSpreadsheet className="size-16 text-amethyst-500" />}
        lines={[{ text: tr("Office 部署工具与校验", "Office deployment tools & verification") }]}
        subtitle={
          <>
            {tr(
              "官方 ODT 直链 + 配置生成 + 历史哈希校验",
              "Direct official ODT + config builder + legacy hash verifier",
            )}
            <br />
            {tr(
              "Office 安装包由微软 ODT 从官方 CDN 自动拉取，不收录第三方直链与网盘镜像。",
              "Office payloads are fetched from Microsoft's CDN by ODT — no third-party direct links or netdisk mirrors.",
            )}
          </>
        }
      />

      <div className="container-narrow pb-16 pt-10">
        <nav
          className="mb-6 flex flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {tr("首页", "Home")}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={localeHref(locale, "office")} className="hover:text-amethyst-500">
            Office
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{tr("部署工具", "Tools")}</span>
        </nav>

        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-ink-900">{tr("零第三方镜像", "No third-party mirrors")}</p>
              <p className="mt-0.5 text-xs leading-5 text-ink-600">
                {tr("ODT 直链每次自动刷新，安装包由 ODT 从微软 CDN 拉取。", "ODT direct link refreshes automatically; payloads come from Microsoft's CDN via ODT.")}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4">
            <LockKeyhole className="mt-0.5 size-5 shrink-0 text-amethyst-600" />
            <div>
              <p className="text-sm font-bold text-ink-900">{tr("不存零售死链", "No dead retail links")}</p>
              <p className="mt-0.5 text-xs leading-5 text-ink-600">
                {tr("只生成官方 Product ID 与 XML，避免 CDN 链接失效。", "Only Product IDs and XML are generated; no unstable CDN links.")}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-white p-4">
            <FileSpreadsheet className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-bold text-ink-900">{tr("历史哈希只读索引", "Read-only legacy hashes")}</p>
              <p className="mt-0.5 text-xs leading-5 text-ink-600">
                {tr("老版本只给元数据与 SHA-1，下载后本地比对。", "Legacy releases list metadata and SHA-1 only; verify offline.")}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <OfficeOdtBuilder series={doc.modern} locale={locale} odt={official.odt} />
          <OfficeLegacyTools legacy={doc.legacy} locale={locale} />
        </div>

        <div className="mt-8 rounded-2xl border border-line bg-[#fbfaff] p-5 text-xs leading-6 text-ink-600">
          <p className="font-bold text-ink-900">{tr("数据说明与风险提示", "Data notes & risk notice")}</p>
          <p className="mt-1.5">
            {tr(
              "Product ID 对应微软官方 ODT 文档；不同授权计划（如企业版、商业版、教育版、政府版）可能需要不同的 Product ID 或通道，请在部署前用微软官方文档核对。生成器不会调用任何微软接口，也不会保存或上传你选择的本地文件。",
              "Product IDs follow Microsoft's official ODT documentation. Different licence plans may require different IDs or channels — verify with Microsoft docs before deployment. This builder calls no Microsoft API and never stores or uploads local files.",
            )}
          </p>
          <p className="mt-1.5">
            {tr(
              "Office 2007/2010/2013 条目为 MSDN 历史镜像的元数据与 SHA-1 归档，仅用于你已合法持有的原版文件比对，不构成下载来源；SHA-1 碰撞强度较弱，若你另有可信 SHA-256 来源，请优先使用 SHA-256 校验。",
              "Office 2007/2010/2013 entries archive MSDN metadata and SHA-1 values solely for verifying files you already have lawful access to; they are not download sources. SHA-1 is cryptographically weak — prefer SHA-256 when you have a trusted SHA-256 value.",
            )}
          </p>
        </div>
      </div>
    </>
  );
}