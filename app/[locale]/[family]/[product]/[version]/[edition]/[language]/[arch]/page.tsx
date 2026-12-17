import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, TriangleAlert } from "lucide-react";
import {
  findReleaseByRoute,
  formatBytes,
  formatDate,
  getProduct,
  getProductReleases,
  getProvider,
  getReleaseLinks,
  getReleaseVaultToken,
  localizedProduct,
  providerLabel,
  releaseEditionPath,
  releaseLanguagePath,
  releasePath,
  releaseRoute,
  releaseVersionPath,
  releases,
} from "@/lib/data";
import { editionLabel, familyText, isLocale, languageLabel, localeHref, statusNames, t, versionLabel, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { CopyButton } from "@/components/copy-button";
import { ReleaseSources, type ReleaseSourceLink } from "@/components/release-sources";
import { absoluteUrl } from "@/lib/utils";

// 静态导出只接受已生成的镜像地址；失效或无链接地址直接 404，不在 dev 中抛 500。
export const dynamicParams = false;

export function generateStaticParams() {
  return ["cn", "en"].flatMap((locale) => releases.map((release) => ({ locale, ...releaseRoute(release) })));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{
    locale: string;
    family: string;
    product: string;
    version: string;
    edition: string;
    language: string;
    arch: string;
  }>;
}): Promise<Metadata> {
  const { locale: raw, ...route } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const release = findReleaseByRoute(route);
  if (!release) return {};
  const product = getProduct(release.product_slug);
  if (!product) return {};
  const local = localizedProduct(product, locale);
  const path = releasePath(release);
  const displayFilename =
    release.filename ||
    (locale === "cn" ? "官方下载页（ISO 文件名以下载页为准）" : "Official download page (filename shown on page)");

  const title =
    locale === "cn"
      ? `${local.name} ${versionLabel(locale, release.version)} ${release.arch} ${languageLabel(locale, release.language, release.language_name)} 下载`
      : `${local.name} ${versionLabel(locale, release.version)} ${release.arch} ${languageLabel(locale, release.language, release.language_name)} download`;

  return {
    title,
    description:
      locale === "cn"
        ? `文件 ${displayFilename}，约 ${formatBytes(release.size_bytes)}，${
            release.sha256 || release.sha512 ? "官方校验码已收录，" : ""
          }可按语言、架构查看网盘来源。官方直链仅保留厂商当前提供的版本。`
        : `${displayFilename}, about ${formatBytes(release.size_bytes)}. ${
            release.sha256 || release.sha512 ? "Official checksum recorded. " : ""
          }Cloud-drive sources are listed by language and architecture; official links remain only for the vendor's current release.`,
    alternates: {
      canonical: localeHref(locale, path),
      languages: { "zh-CN": `/cn/${path}`, en: `/en/${path}` },
    },
    openGraph: {
      url: absoluteUrl(localeHref(locale, path)),
      description: `${languageLabel(locale, release.language, release.language_name)} · ${release.arch} · ${editionLabel(locale, release.edition)}`,
    },
  };
}

export default async function ReleasePage({
  params,
}: {
  params: Promise<{
    locale: string;
    family: string;
    product: string;
    version: string;
    edition: string;
    language: string;
    arch: string;
  }>;
}) {
  const { locale: raw, ...route } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const release = findReleaseByRoute(route);
  if (!release) notFound();
  const product = getProduct(release.product_slug);
  if (!product || product.family !== route.family) notFound();

  const local = localizedProduct(product, locale);
  const allLinks = getReleaseLinks(release.id);
  const toSourceLink = (link: (typeof allLinks)[number]): ReleaseSourceLink => {
    const provider = getProvider(link.provider);
    return {
      id: link.id,
      provider: link.provider,
      providerName: providerLabel(link.provider, locale),
      providerKind: provider?.kind ?? "official",
      homepage:
        provider?.homepage || (link.provider === "official" ? product.official_url : null),
      linkType: link.link_type,
      status: link.status,
      requiresSignin: link.requires_signin,
      note: link.note,
      accessCode: link.access_code,
    };
  };
  const directLinks: ReleaseSourceLink[] = allLinks
    .filter((link) => !link.requires_signin)
    .map(toSourceLink);
  const signinLinks: ReleaseSourceLink[] = allLinks
    .filter((link) => link.requires_signin)
    .map(toSourceLink);
  const vaultToken = getReleaseVaultToken(release.id);
  const others = getProductReleases(product.slug).filter((r) => r.id !== release.id);
  // 同一版本 / 版本类型 / 架构下的所有语言入口：语言只影响页面文字，不应影响可选下载语言
  const languageChoices = Array.from(
    getProductReleases(product.slug)
      .filter(
        (r) =>
          r.version === release.version &&
          r.build === release.build &&
          r.edition === release.edition &&
          r.arch === release.arch &&
          Boolean(r.language),
      )
      .reduce((map, item) => {
        if (!map.has(item.language)) map.set(item.language, item);
        return map;
      }, new Map<string, typeof release>())
      .values(),
  );
  const usable = allLinks.filter((l) => l.status === "active").length;
  const path = releasePath(release);
  const hasChecksum = Boolean(release.sha256 || release.sha512);
  const checksumLabel = release.sha256 ? dict.release.sha : release.sha512 ? dict.release.sha512 : dict.release.sha;
  const checksum = release.sha256 ?? release.sha512 ?? null;
  const digestBits = release.sha512 && !release.sha256 ? "512" : "256";
  const releaseNotes = release.notes ?? "";
  const shaUnpublished = !checksum && releaseNotes.includes("微软未公布");
  const sizeUnpublished = release.size_bytes <= 0 && releaseNotes.includes("未公布");
  const notPublishedText = locale === "cn" ? "微软未公布" : "Not published by Microsoft";
  const displayFilename =
    release.filename ||
    (locale === "cn" ? "官方下载页（ISO 文件名以下载页为准）" : "Official download page (filename shown on page)");
  const verifyFilename = release.filename || "windows.iso";

  const cmd = {
    windows: `certutil -hashfile "${verifyFilename}" SHA${digestBits}`,
    macos: `shasum -a ${digestBits} "${verifyFilename}"`,
    linux: `sha${digestBits}sum "${verifyFilename}"`,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${local.name} ${versionLabel(locale, release.version)}`,
    applicationCategory: "OperatingSystem",
    operatingSystem: product.family === "office" ? "Windows" : local.name,
    softwareVersion: versionLabel(locale, release.version),
    fileSize: formatBytes(release.size_bytes),
    offers: { "@type": "Offer", price: "0", priceCurrency: "CNY" },
    url: absoluteUrl(localeHref(locale, path)),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ContentPage
        detail
        title={`${local.name} ${versionLabel(locale, release.version)}`}
        lead={
          <>
            <span className="flex flex-wrap gap-x-9 gap-y-2">
              <span className="block">
                <span className="block text-[0.75rem] font-medium tracking-wide text-ink-400">
                  {dict.release.language}
                </span>
                <span className="mt-0.5 block text-[1rem] text-ink-600">
                  {languageLabel(locale, release.language, release.language_name)}
                </span>
              </span>
              <span className="block">
                <span className="block text-[0.75rem] font-medium tracking-wide text-ink-400">
                  {dict.release.arch}
                </span>
                <span className="mt-0.5 block text-[1rem] text-ink-600">{release.arch}</span>
              </span>
              <span className="block">
                <span className="block text-[0.75rem] font-medium tracking-wide text-ink-400">
                  {dict.release.edition}
                </span>
                <span className="mt-0.5 block text-[1rem] text-ink-600">{editionLabel(locale, release.edition)}</span>
              </span>
            </span>
            <span className="mt-2 block text-[0.9375rem] text-ink-400">
              {dict.release.usable(usable)} · {hasChecksum ? dict.release.shaHintYes : shaUnpublished ? notPublishedText : dict.release.shaHintNo}
            </span>
          </>
        }
      >
        <nav
          className="mb-7 flex flex-wrap items-center gap-2 text-[0.875rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={localeHref(locale, product.family)} className="hover:text-amethyst-500">
            {familyText[locale][product.family].label}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={localeHref(locale, `${product.family}/${product.slug}`)} className="hover:text-amethyst-500">
            {local.name}
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={localeHref(locale, releaseVersionPath(release))}
            className="hover:text-amethyst-500"
          >
            {versionLabel(locale, release.version)}
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={localeHref(locale, releaseEditionPath(release))}
            className="hover:text-amethyst-500"
          >
            {editionLabel(locale, release.edition)}
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={localeHref(locale, releaseLanguagePath(release))}
            className="hover:text-amethyst-500"
          >
            {languageLabel(locale, release.language, release.language_name)}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{release.arch}</span>
        </nav>

        {languageChoices.length > 1 ? (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="text-[0.875rem] font-medium text-ink-400">
              {locale === "cn" ? "下载语言" : "Download language"}:
            </span>
            {languageChoices.map((item) => {
              const active = item.id === release.id;
              return (
                <Link
                  key={item.id}
                  href={localeHref(locale, releasePath(item))}
                  className={`rounded-full border-[1.5px] px-3.5 py-1.5 text-[0.875rem] font-semibold transition ${
                    active
                      ? "border-amethyst-500 bg-amethyst-500 text-white"
                      : "border-line bg-white text-ink-600 hover:border-amethyst-400 hover:text-amethyst-600"
                  }`}
                >
                  {languageLabel(locale, item.language)}
                </Link>
              );
            })}
          </div>
        ) : null}

        <div className="download-card">
          <div className="mb-5">
            <p className="text-[0.9375rem] font-medium text-ink-400">{dict.release.filename}</p>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="min-w-0 break-all font-mono text-[1.25rem] leading-7 text-ink-900">
                {displayFilename}
              </p>
              <CopyButton value={displayFilename} compact copiedLabel={dict.release.copied} label={dict.release.copyName} />
            </div>
          </div>

          <dl>
            <div className="meta-row">
              <dt>{dict.release.category}</dt>
              <dd>{familyText[locale][product.family].label}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.operatingSystem}</dt>
              <dd>{local.name}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.version}</dt>
              <dd>{versionLabel(locale, release.version)}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.build}</dt>
              <dd>{release.build || "—"}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.edition}</dt>
              <dd>{editionLabel(locale, release.edition)}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.language}</dt>
              <dd>
                {languageLabel(locale, release.language, release.language_name)}
                {release.language === "multi" || release.language === "mul" ? null : ` (${release.language})`}
              </dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.arch}</dt>
              <dd>{release.arch}</dd>
            </div>
            <div className="meta-row">
              <dt>{checksumLabel}</dt>
              <dd className={checksum ? "is-wrap" : undefined}>
                {checksum ? (
                  <span className="meta-code">
                    <span className="meta-code-text" title={checksum}>
                      {checksum}
                    </span>
                    <CopyButton value={checksum} compact copiedLabel={dict.release.copied} label={`${dict.release.copySha} ${checksumLabel}`} />
                  </span>
                ) : shaUnpublished ? (
                  <span className="text-ink-400">{notPublishedText}</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600">
                    <TriangleAlert className="size-3" />
                    {dict.release.shaMissing}
                  </span>
                )}
              </dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.size}</dt>
              <dd>
                {release.size_bytes > 0
                  ? formatBytes(release.size_bytes)
                  : sizeUnpublished
                    ? notPublishedText
                    : "—"}
              </dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.releaseDate}</dt>
              <dd>{formatDate(release.release_date)}</dd>
            </div>
            <div className="meta-row">
              <dt>{dict.release.eol}</dt>
              <dd>{release.eol ? formatDate(release.eol) : dict.release.eolUnknown}</dd>
            </div>
            {release.notes && locale === "cn" ? (
              <div className="meta-row">
                <dt>{dict.release.notes}</dt>
                <dd className="is-wrap text-[1.0625rem] leading-7 text-ink-600">{release.notes}</dd>
              </div>
            ) : null}
          </dl>

          <ReleaseSources
            locale={locale}
            vaultToken={vaultToken}
            filename={release.filename || displayFilename}
            directLinks={directLinks}
            signinLinks={signinLinks}
          />
        </div>

        <div className="mt-5 rounded-xl border border-amethyst-100 bg-amethyst-50/60 px-5 py-4">
          <p className="text-[1rem] font-bold text-amethyst-700">
            {dict.release.verifyTitle}
          </p>
          <p className="mt-1.5 text-[0.9375rem] leading-7 text-ink-400">{dict.release.verifyDesc}</p>
          <div className="mt-3 space-y-2">
            {(
              [
                ["Windows", cmd.windows],
                ["macOS", cmd.macos],
                ["Linux", cmd.linux],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="flex items-center gap-2 rounded-lg bg-white px-3 py-2">
                <span className="w-16 shrink-0 text-[12.5px] text-ink-400">{label}</span>
                <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-ink-900">
                  {value}
                </code>
                <CopyButton value={value} compact copiedLabel={dict.release.copied} label={`${label} ${dict.release.verifyTitle}`} />
              </div>
            ))}
          </div>
        </div>

        {others.length ? (
          <>
            <p className="mt-10 text-center text-[0.875rem] text-ink-400">
              {dict.release.otherVersions(local.name)}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {others.map((item) => (
                <Link
                  key={item.id}
                  href={localeHref(locale, releasePath(item))}
                  className="rounded-full border-[1.5px] border-amethyst-200 px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                >
                  {versionLabel(locale, item.version)} · {item.arch}
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </ContentPage>
    </>
  );
}
