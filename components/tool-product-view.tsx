import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { localizedProduct } from "@/lib/data";
import { getTool, getToolPublicData } from "@/lib/tools";
import { familyText, localeHref, t, type Locale } from "@/lib/i18n";
import type { Family, Product } from "@/lib/types";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { ToolDownloadCard } from "@/components/tool-download-card";

export function ToolProductView({
  locale,
  product,
}: {
  locale: Locale;
  product: Product;
}) {
  const tool = getTool(product.slug);
  if (!tool) return null;
  const dict = t(locale);
  const local = localizedProduct(product, locale);
  const data = getToolPublicData(tool, locale);
  const familyMeta = familyText[locale][product.family as Family];
  const versionText = data.version && data.version !== "—" ? data.version : "";
  const subtitleParts = [local.vendor, familyMeta.label].filter(Boolean);

  const versionLabel = locale === "cn" ? "最新版本" : "Latest version";
  const publishedLabel = locale === "cn" ? "发布时间" : "Published";
  const downloadTitle = locale === "cn" ? "下载与使用" : "Download & usage";
  const sourcesTitle = locale === "cn" ? "下载来源" : "Download sources";
  const stepsTitle = locale === "cn" ? "使用步骤" : "How to use";
  const aboutTitle = locale === "cn" ? "工具说明" : "About this tool";
  const hint =
    locale === "cn"
      ? "版本与链接自动同步；真实下载地址只在点击时从加密分片还原。"
      : "Version and links update automatically; real URLs are decrypted only when you click.";

  const externalLinks = [
    data.homepage
      ? { href: data.homepage, label: locale === "cn" ? "官方网站" : "Official site" }
      : null,
    data.repoUrl && data.repoUrl !== data.homepage
      ? { href: data.repoUrl, label: "GitHub" }
      : null,
    data.releaseUrl && data.releaseUrl !== data.repoUrl && data.releaseUrl !== data.homepage
      ? { href: data.releaseUrl, label: locale === "cn" ? "最新发布页" : "Latest release" }
      : null,
    data.downloadPage && data.downloadPage !== data.homepage
      ? { href: data.downloadPage, label: locale === "cn" ? "官方下载页" : "Download page" }
      : null,
  ].filter((item): item is { href: string; label: string } => Boolean(item));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: local.name,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Windows",
    softwareVersion: versionText || undefined,
    description: local.description,
    url: data.homepage || undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        icon={<ProductMark slug={product.slug} family={product.family} className="size-16" />}
        lines={[{ text: local.name }]}
        subtitle={
          <>
            {local.tagline}
            {subtitleParts.length ? (
              <>
                <br />
                {subtitleParts.join(" · ")}
              </>
            ) : null}
          </>
        }
      />

      <div className="container-flow pb-16 pt-10">
        <nav
          className="mx-auto mb-6 flex w-full max-w-[720px] flex-wrap items-center justify-center gap-1.5 text-[0.8125rem] text-ink-400"
          aria-label="breadcrumb"
        >
          <Link href={localeHref(locale)} className="hover:text-amethyst-500">
            {dict.common.home}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={localeHref(locale, product.family)} className="hover:text-amethyst-500">
            {familyMeta.label}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{local.name}</span>
        </nav>

        <section className="stage" aria-label={downloadTitle}>
          <div className="flex justify-center">
            <span className="step-num">1</span>
          </div>
          <h2 className="step-title">{downloadTitle}</h2>
          <p className="step-hint">{hint}</p>

          <div className="stage-body mx-auto w-full max-w-[720px] space-y-4">
            <div className="download-card tool-detail-card">
              <div className="tool-summary-chips">
                {versionText ? (
                  <span className="tool-chip">
                    {versionLabel} <strong>{versionText}</strong>
                  </span>
                ) : null}
                <span className="tool-chip" data-status={data.status}>
                  {data.statusLabel}
                </span>
                {data.license ? <span className="tool-chip">{data.license}</span> : null}
                {data.publishedAt ? (
                  <span className="tool-chip">
                    {publishedLabel} {data.publishedAt}
                  </span>
                ) : null}
              </div>

              {externalLinks.length ? (
                <div className="tool-external-links">
                  {externalLinks.map((item) => (
                    <a
                      key={item.href}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-amethyst-200 px-3.5 py-1.5 text-[0.8125rem] font-semibold text-amethyst-700 transition-colors hover:bg-amethyst-50"
                    >
                      {item.label}
                      <ExternalLink className="size-3.5" />
                    </a>
                  ))}
                </div>
              ) : null}

              <div className="tool-download-wrap">
                <p className="text-[0.8125rem] font-semibold text-amethyst-600">{sourcesTitle}</p>
                <div className="mt-2.5">
                  <ToolDownloadCard
                    locale={locale}
                    vaultToken={data.vaultToken}
                    links={data.links}
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-amethyst-100 bg-white p-6">
              <h3 className="text-[1.05rem] font-bold text-amethyst-800">{stepsTitle}</h3>
              <ol className="tool-steps mt-3">
                {data.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>

            {data.notes ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[0.875rem] leading-6 text-amber-800">
                {data.notes}
              </p>
            ) : null}

            <details className="status-note">
              <summary>{aboutTitle}</summary>
              <p>{local.description}</p>
            </details>
          </div>
        </section>
      </div>
    </>
  );
}