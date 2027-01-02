import Link from "next/link";
import { ChevronDown, ChevronRight, ExternalLink } from "lucide-react";
import { localizedProduct } from "@/lib/data";
import { getTool, getToolPublicData } from "@/lib/tools";
import { familyText, localeHref, t, type Locale } from "@/lib/i18n";
import type { Family, Product } from "@/lib/types";
import { PageHero } from "@/components/page-hero";
import { ProductMark } from "@/components/product-icon";
import { ToolDetailFlow } from "@/components/tool-detail-flow";
import { StatusBadge, toolStatusTone } from "@/components/status-badge";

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
  const statusLabel = locale === "cn" ? "维护状态" : "Status";
  const licenceLabel = locale === "cn" ? "许可" : "Licence";
  const publishedLabel = locale === "cn" ? "发布时间" : "Published";
  const linksLabel = locale === "cn" ? "相关链接" : "Links";
  const downloadTitle = locale === "cn" ? "下载与使用" : "Download & usage";
  const stepsTitle = locale === "cn" ? "使用步骤" : "How to use";
  const aboutTitle = locale === "cn" ? "工具说明" : "About this tool";
  const notesTitle = locale === "cn" ? "注意事项" : "Notes";
  const hint = !data.hasLinks
    ? data.status === "discontinued"
      ? locale === "cn"
        ? "该工具已停止维护，以下为历史资料，本站不再提供下载。"
        : "This tool is discontinued; the information below is kept for reference and no download is provided."
      : data.status === "source-gone"
        ? locale === "cn"
          ? "作者的官方发布仓库已无法访问（GitHub 404），失效的下载链接已下架；若仓库恢复，本站会自动同步回来。"
          : "The author's official release repository is no longer reachable (GitHub 404); dead download links have been removed and will return automatically if the repository does."
        : locale === "cn"
          ? "该工具暂未登记站内下载链接，可通过下方官方链接了解获取方式。"
          : "No in-site download link is recorded for this tool; use the official links below."
    : locale === "cn"
      ? "选择来源后点击文件名下载；真实下载地址只在点击时从加密分片还原。"
      : "Pick a source, then click the filename to download; real URLs are decrypted only when you click.";
  const emptyText =
    !data.hasLinks && data.status === "discontinued"
      ? locale === "cn"
        ? "该工具已停止维护，本站暂未登记下载链接。"
        : "This tool is discontinued and has no download links recorded here."
      : !data.hasLinks && data.status === "source-gone"
        ? locale === "cn"
          ? "原发布仓库已无法访问，本站已下架全部下载链接。"
          : "The original release repository is unreachable; all download links have been removed."
        : undefined;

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

  const info = (
    <dl>
      <div className="meta-row" key="version">
        <dt>{versionLabel}</dt>
        <dd className="font-semibold">{versionText || "—"}</dd>
      </div>
      <div className="meta-row" key="status">
        <dt>{statusLabel}</dt>
        <dd>
          <StatusBadge
            tone={toolStatusTone(data.status)}
            dot
            className="px-2.5 py-1 text-[0.875rem] leading-5"
          >
            {data.statusLabel}
          </StatusBadge>
        </dd>
      </div>
      {data.license ? (
        <div className="meta-row" key="license">
          <dt>{licenceLabel}</dt>
          <dd>{data.license}</dd>
        </div>
      ) : null}
      {data.publishedAt ? (
        <div className="meta-row" key="published">
          <dt>{publishedLabel}</dt>
          <dd>{data.publishedAt}</dd>
        </div>
      ) : null}
      {externalLinks.length ? (
        <div className="meta-row" key="links">
          <dt>{linksLabel}</dt>
          <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {externalLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-amethyst-600 hover:underline"
              >
                {item.label}
                <ExternalLink className="size-3.5" />
              </a>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );

  const after = (
    <div className="tool-extra-card">
      {/* 源站已下线时没有可下载的东西，使用步骤（打开 Releases 下载…）不再展示 */}
      {data.steps.length && data.status !== "source-gone" ? (
        <details className="fold-panel" key="steps">
          <summary className="fold-summary">
            <span className="fold-title">{stepsTitle}</span>
            <ChevronDown className="fold-caret" />
          </summary>
          <div className="fold-body">
            <ol className="tool-steps">
              {data.steps.map((step, index) => (
                <li key={`${index}-${step}`}>{step}</li>
              ))}
            </ol>
          </div>
        </details>
      ) : null}

      {local.description ? (
        <details className="fold-panel" key="about">
          <summary className="fold-summary">
            <span className="fold-title">{aboutTitle}</span>
            <ChevronDown className="fold-caret" />
          </summary>
          <div className="fold-body">
            <p>{local.description}</p>
          </div>
        </details>
      ) : null}

      {data.notes ? (
        <details className="fold-panel fold-panel-note" key="notes">
          <summary className="fold-summary">
            <span className="fold-title">{notesTitle}</span>
            <ChevronDown className="fold-caret" />
          </summary>
          <div className="fold-body">
            <p className="fold-note">{data.notes}</p>
          </div>
        </details>
      ) : null}
    </div>
  );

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

      <div className="container-detail pb-16 pt-10">
        <nav
          className="mb-6 flex w-full flex-wrap items-center gap-1.5 text-[0.8125rem] text-ink-400"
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

        <ToolDetailFlow
          locale={locale}
          links={data.links}
          vaultToken={data.vaultToken}
          downloadTitle={downloadTitle}
          hint={hint}
          emptyText={emptyText}
          info={info}
          after={after}
        />
      </div>
    </>
  );
}