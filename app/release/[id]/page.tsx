import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarClock,
  ChevronRight,
  FileArchive,
  LifeBuoy,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  familyHref,
  familyMeta,
  formatBytes,
  formatDate,
  getLinkGroups,
  getProduct,
  getProductReleases,
  getRelease,
  getReleaseLinks,
  productHref,
  releases,
  releaseSummary,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import { absoluteUrl } from "@/lib/utils";
import { ProductMark } from "@/components/product-mark";
import { DownloadLinkRow, HashRow } from "@/components/download-link";
import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/ui/badge";
import { SupportBadge } from "@/components/status-badge";

export function generateStaticParams() {
  return releases.map((r) => ({ id: r.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const release = getRelease(id);
  if (!release) return {};
  const product = getProduct(release.product_slug);
  const title = `${product?.name ?? ""} ${release.version} ${release.arch} ${release.language_name} 下载`;
  return {
    title,
    description: `${title}。文件 ${release.filename}，约 ${formatBytes(release.size_bytes)}，${
      release.sha256 ? `SHA-256 已收录，` : ""
    }提供官方直链、网盘镜像与 eD2k 多种下载方式。`,
    alternates: { canonical: `/release/${release.id}/` },
    openGraph: {
      title: `${title} · ${SITE.name}`,
      description: releaseSummary(release),
      url: absoluteUrl(`/release/${release.id}/`),
    },
  };
}

export default async function ReleasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const release = getRelease(id);
  if (!release) notFound();

  const product = getProduct(release.product_slug);
  if (!product) notFound();

  const current = familyMeta(product.family);
  const groups = getLinkGroups(release.id);
  const all = getReleaseLinks(release.id);
  const usable = all.filter((l) => l.status === "active").length;
  const pending = all.filter((l) => l.status === "unchecked").length;
  const others = getProductReleases(product.slug).filter((r) => r.id !== release.id);
  const title = `${product.name} ${release.version}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: title,
    applicationCategory: "OperatingSystem",
    operatingSystem: current.name,
    softwareVersion: release.version,
    fileFormat: "application/x-iso9660-image",
    fileSize: `${release.size_bytes}`,
    inLanguage: release.language,
    publisher: { "@type": "Organization", name: product.vendor },
    url: absoluteUrl(`/release/${release.id}/`),
    description: `${title} ${releaseSummary(release)}，文件 ${release.filename}。`,
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "首页", item: absoluteUrl("/") },
      {
        "@type": "ListItem",
        position: 2,
        name: current.name,
        item: absoluteUrl(familyHref(product.family)),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: product.name,
        item: absoluteUrl(productHref(product.slug)),
      },
      { "@type": "ListItem", position: 4, name: title, item: absoluteUrl(`/release/${release.id}/`) },
    ],
  };

  const infoRows: { key: string; value: React.ReactNode; wide?: boolean }[] = [
    {
      key: "系统分类",
      value: (
        <Link
          href={familyHref(product.family)}
          className="text-brand-600 hover:underline dark:text-brand-300"
        >
          {current.name}
        </Link>
      ),
    },
    {
      key: "产品",
      value: (
        <Link
          href={productHref(product.slug)}
          className="text-brand-600 hover:underline dark:text-brand-300"
        >
          {product.name}
        </Link>
      ),
    },
    { key: "版本", value: release.version },
    { key: "Build", value: release.build },
    { key: "版本通道", value: `${release.channel} · ${release.edition}` },
    { key: "语言", value: `${release.language_name}（${release.language}）` },
    { key: "架构", value: release.arch },
    { key: "体积", value: `≈ ${formatBytes(release.size_bytes)}` },
    {
      key: "原始文件名",
      wide: true,
      value: <span className="font-mono text-[11px] leading-4 break-all">{release.filename}</span>,
    },
    { key: "SHA-256", value: <HashRow sha256={release.sha256} /> },
    { key: "发布日期", value: formatDate(release.release_date) },
    { key: "支持终止", value: release.eol ? formatDate(release.eol) : "以官方公告为准" },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />

      <div className="container-page pt-8">
        <nav
          className="flex flex-wrap items-center gap-1.5 text-[12px] text-zinc-400 dark:text-zinc-500"
          aria-label="面包屑"
        >
          <Link href="/" className="transition-colors hover:text-brand-600 dark:hover:text-brand-300">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={familyHref(product.family)}
            className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
          >
            {current.name}
          </Link>
          <ChevronRight className="size-3" />
          <Link
            href={productHref(product.slug)}
            className="transition-colors hover:text-brand-600 dark:hover:text-brand-300"
          >
            {product.name}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-zinc-600 dark:text-zinc-300">{release.version}</span>
        </nav>
      </div>

      <div className="container-page pt-6">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* ---------------- main ---------------- */}
          <div className="min-w-0">
            <div className="flex items-start gap-4">
              <ProductMark product={product} size="lg" className="hidden sm:grid" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-zinc-900 dark:text-white">
                    {title}
                  </h1>
                  {release.latest ? (
                    <Badge variant="brand" className="gap-1">
                      <Sparkles className="size-3" />
                      最新
                    </Badge>
                  ) : null}
                  <SupportBadge status={release.support_status} />
                </div>
                <p className="mt-1.5 text-[13px] text-zinc-500 dark:text-zinc-400">
                  {releaseSummary(release)} · Build {release.build} · ≈{" "}
                  {formatBytes(release.size_bytes)}
                </p>
              </div>
            </div>

            {/* filename */}
            <div className="mt-5 flex items-start gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-white/10 dark:bg-white/[0.04]">
              <FileArchive className="mt-0.5 size-4 shrink-0 text-zinc-400" />
              <span className="mono min-w-0 flex-1 break-all text-zinc-600 dark:text-zinc-300">
                {release.filename}
              </span>
              <CopyButton value={release.filename} compact />
            </div>

            {release.notes ? (
              <p className="mt-3 rounded-xl border border-brand-500/15 bg-brand-50/60 px-3.5 py-2.5 text-[12.5px] leading-6 text-brand-900/80 dark:border-brand-400/20 dark:bg-brand-500/[0.07] dark:text-brand-200/90">
                {release.notes}
              </p>
            ) : null}

            {/* downloads */}
            <section className="mt-8">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-semibold tracking-tight text-zinc-900 dark:text-white">
                    下载方式
                  </h2>
                  <p className="mt-1 text-[12px] text-zinc-500 dark:text-zinc-400">
                    {all.length} 个来源 · {usable} 个可用
                    {pending > 0 ? ` · ${pending} 个待巡检` : ""} · 状态由巡检脚本维护
                  </p>
                </div>
                <Link
                  href="/status/"
                  className="shrink-0 text-[11.5px] text-zinc-400 transition-colors hover:text-brand-600 dark:text-zinc-500"
                >
                  查看巡检 →
                </Link>
              </div>

              {groups.free.length > 0 && (
                <div className="mt-5">
                  <GroupHeading
                    title="无需会员，直接下载"
                    desc="官方直链、eD2k、BT 种子与不限速网盘"
                  />
                  <div className="mt-3 grid gap-2.5">
                    {groups.free.map((link) => (
                      <DownloadLinkRow key={link.id} link={link} />
                    ))}
                  </div>
                </div>
              )}

              {groups.member.length > 0 && (
                <div className="mt-7">
                  <GroupHeading
                    title="适合网盘会员"
                    desc="非会员会限速，有对应会员时速度明显更快"
                  />
                  <div className="mt-3 grid gap-2.5">
                    {groups.member.map((link) => (
                      <DownloadLinkRow key={link.id} link={link} />
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* verify */}
            <section className="mt-9 rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-white/10 dark:bg-white/[0.035]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                  下载后先校验
                </h2>
              </div>
              <p className="mt-1.5 text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">
                在命令行执行下面的命令，把输出的哈希与上方 SHA-256 比对。完全一致才说明文件未被篡改。
              </p>
              <div className="mt-3 grid gap-2">
                {[
                  { os: "Windows", cmd: `certutil -hashfile "${release.filename}" SHA256` },
                  { os: "macOS", cmd: `shasum -a 256 "${release.filename}"` },
                  { os: "Linux", cmd: `sha256sum "${release.filename}"` },
                ].map((item) => (
                  <div
                    key={item.os}
                    className="flex items-center gap-2 rounded-lg border border-zinc-200/70 bg-zinc-50/70 px-2.5 py-2 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <span className="w-14 shrink-0 text-[11px] font-medium text-zinc-400">
                      {item.os}
                    </span>
                    <code className="mono min-w-0 flex-1 truncate text-zinc-600 dark:text-zinc-300">
                      {item.cmd}
                    </code>
                    <CopyButton value={item.cmd} compact />
                  </div>
                ))}
              </div>
              {!release.sha256 ? (
                <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11.5px] leading-5 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                  <LifeBuoy className="mt-0.5 size-3.5 shrink-0" />
                  该版本暂未收录官方公布的 SHA-256，请以{" "}
                  <a
                    href={release.official_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2"
                  >
                    官方页面
                  </a>{" "}
                  公布的校验值为准。
                </p>
              ) : null}
            </section>

            {/* others */}
            {others.length > 0 && (
              <section className="mt-9">
                <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                  {product.name} 的其他版本
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {others.map((r) => (
                    <Link
                      key={r.id}
                      href={`/release/${r.id}/`}
                      className="flex items-center gap-2 rounded-xl border border-zinc-200/90 bg-white px-3 py-2 text-[12.5px] text-zinc-700 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-brand-400/40"
                    >
                      <span className="font-medium">{r.version}</span>
                      <span className="text-zinc-400">{r.arch}</span>
                      <span className="text-zinc-400">{r.language_name}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ---------------- side ---------------- */}
          <aside className="min-w-0 lg:sticky lg:top-24 lg:h-fit">
            <div className="card overflow-hidden">
              <div className="border-b border-zinc-100 bg-zinc-50/60 px-5 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.12em] text-zinc-500 dark:text-zinc-400">
                  镜像信息
                </h2>
              </div>
              <dl className="divide-y divide-zinc-100 px-5 dark:divide-white/[0.07]">
                {infoRows.map((row) =>
                  row.wide ? (
                    <div key={row.key} className="py-3">
                      <dt className="text-[12px] text-zinc-400 dark:text-zinc-500">{row.key}</dt>
                      <dd className="mt-1 min-w-0 text-[12.5px] leading-5 text-zinc-700 dark:text-zinc-200">
                        {row.value}
                      </dd>
                    </div>
                  ) : (
                    <div key={row.key} className="grid grid-cols-[92px_1fr] gap-3 py-3">
                      <dt className="text-[12px] text-zinc-400 dark:text-zinc-500">{row.key}</dt>
                      <dd className="min-w-0 text-[12.5px] leading-5 text-zinc-700 dark:text-zinc-200">
                        {row.value}
                      </dd>
                    </div>
                  ),
                )}
              </dl>
              <div className="border-t border-zinc-100 p-4 dark:border-white/10">
                <a
                  href={release.official_url}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="flex h-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-[12.5px] font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-200"
                >
                  前往官方页面 ↗
                </a>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-white/10 dark:bg-white/[0.035]">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-zinc-700 dark:text-zinc-200">
                <CalendarClock className="size-3.5 text-zinc-400" />
                链接状态说明
              </p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-zinc-500 dark:text-zinc-400">
                「可用」表示最近一次探测正常；「待巡检」为新补链接尚未验证；「已失效」的链接会保留记录，等待人工补档。
              </p>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}

function GroupHeading({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <h3 className="text-[13.5px] font-semibold text-zinc-800 dark:text-zinc-100">{title}</h3>
      <span className="text-[11.5px] text-zinc-400 dark:text-zinc-500">{desc}</span>
    </div>
  );
}
