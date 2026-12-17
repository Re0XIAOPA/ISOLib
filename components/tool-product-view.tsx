import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { getProductsByFamily, localizedProduct, productPath } from "@/lib/data";
import { getTool, getToolPublicData } from "@/lib/tools";
import { familyText, localeHref, t, type Locale } from "@/lib/i18n";
import type { Family, Product } from "@/lib/types";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { ToolDownloadCard } from "@/components/tool-download-card";

const STATUS_TONE: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700",
  "low-frequency": "bg-amber-50 text-amber-700",
  discontinued: "bg-rose-50 text-rose-700",
};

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
  const others = getProductsByFamily(product.family).filter((item) => item.slug !== product.slug);
  const versionText = data.version && data.version !== "—" ? data.version : "";
  const subtitleParts = [local.vendor, familyMeta.label, data.statusLabel, versionText].filter(Boolean);

  const versionLabel = locale === "cn" ? "最新版本" : "Latest version";
  const statusLabel = locale === "cn" ? "维护状态" : "Status";
  const licenceLabel = locale === "cn" ? "许可" : "Licence";
  const publishedLabel = locale === "cn" ? "发布时间" : "Published";
  const downloadTitle = locale === "cn" ? "下载来源" : "Download sources";
  const stepsTitle = locale === "cn" ? "使用步骤" : "How to use";
  const hint =
    locale === "cn"
      ? "工具的下载与使用步骤和系统 ISO 不同；版本与下载链接会自动同步，真实地址只在点击时从加密分片还原。"
      : "Tools do not follow the ISO download flow; version and links update automatically, and real URLs are decrypted only when you click.";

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
            <br />
            {subtitleParts.join(" · ")}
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
              <dl>
                <div className="meta-row">
                  <dt>{versionLabel}</dt>
                  <dd className="font-semibold">{versionText || "—"}</dd>
                </div>
                <div className="meta-row">
                  <dt>{statusLabel}</dt>
                  <dd>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold ${
                        STATUS_TONE[data.status] ?? "bg-amethyst-50 text-amethyst-700"
                      }`}
                    >
                      {data.statusLabel}
                    </span>
                  </dd>
                </div>
                {data.license ? (
                  <div className="meta-row">
                    <dt>{licenceLabel}</dt>
                    <dd>{data.license}</dd>
                  </div>
                ) : null}
                {data.publishedAt ? (
                  <div className="meta-row">
                    <dt>{publishedLabel}</dt>
                    <dd>{data.publishedAt}</dd>
                  </div>
                ) : null}
              </dl>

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
                <p className="text-[0.8125rem] font-semibold text-amethyst-600">
                  {locale === "cn" ? "可用下载" : "Available downloads"}
                </p>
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

            <div className="rounded-xl bg-amethyst-50/70 px-6 py-5 text-[1rem] leading-8 text-ink-600">
              {local.description}
            </div>
          </div>
        </section>

        {others.length ? (
          <>
            <p className="mt-10 text-center text-[0.8125rem] text-ink-400">
              {dict.product.otherProducts(familyMeta.label)}
            </p>
            <div className="mx-auto mt-3 flex w-full max-w-[576px] flex-wrap items-center justify-center gap-2">
              {others.map((item) => (
                <Link
                  key={item.slug}
                  href={localeHref(locale, productPath(item.slug))}
                  className="rounded-full border-[1.5px] border-amethyst-200 px-4 py-1.5 text-[0.875rem] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                >
                  {localizedProduct(item, locale).name}
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}