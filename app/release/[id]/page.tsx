import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, ExternalLink, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  familyHref,
  familyMeta,
  formatBytes,
  formatDate,
  getLinkGroups,
  getProduct,
  getProductReleases,
  getRelease,
  productHref,
  releases,
  releaseSummary,
} from "@/lib/data";
import { SITE } from "@/lib/site";
import { absoluteUrl } from "@/lib/utils";
import { PageHero } from "@/components/page-hero";
import { CopyButton } from "@/components/copy-button";

const providerNames: Record<string, string> = {
  official: "官方直链",
  "123": "123 网盘",
  quark: "夸克网盘",
  baidu: "百度网盘",
  xunlei: "迅雷云盘",
  guangya: "光鸭云盘",
  ed2k: "eD2k 链接",
  torrent: "BT 种子",
};

const statusLabel: Record<string, string> = {
  active: "可用",
  dead: "已失效",
  unchecked: "待巡检",
};

const statusDot: Record<string, string> = {
  active: "bg-emerald-500",
  dead: "bg-rose-500",
  unchecked: "bg-amber-400",
};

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
      release.sha256 ? "SHA-256 已收录，" : ""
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

  const family = familyMeta(product.family);
  const groups = getLinkGroups(release.id);
  const others = getProductReleases(product.slug).filter((r) => r.id !== release.id);
  const usable = [...groups.free, ...groups.member].filter((l) => l.status === "active").length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: `${product.name} ${release.version}`,
    applicationCategory: "OperatingSystem",
    operatingSystem: product.family === "office" ? "Windows" : product.name,
    softwareVersion: release.version,
    fileSize: `${formatBytes(release.size_bytes)}`,
    downloadUrl: release.official_url,
    releaseNotes: release.notes ?? releaseSummary(release),
    offers: { "@type": "Offer", price: "0", priceCurrency: "CNY" },
    url: absoluteUrl(`/release/${release.id}/`),
  };

  const cmd = {
    windows: `certutil -hashfile "${release.filename}" SHA256`,
    macos: `shasum -a 256 "${release.filename}"`,
    linux: `sha256sum "${release.filename}"`,
  };

  const linkRow = (link: (typeof groups.free)[number]) => (
    <div
      key={link.id}
      className={`flex items-center gap-3 rounded-xl border border-amethyst-100 px-3 py-2.5 ${
        link.status === "dead" ? "opacity-60" : ""
      }`}
    >
      <span className={`size-1.5 shrink-0 rounded-full ${statusDot[link.status]}`} />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-medium text-ink-900">
            {providerNames[link.provider] ?? link.provider}
          </span>
          <span className="text-[10.5px] text-ink-400">{statusLabel[link.status]}</span>
          {link.requires_membership ? (
            <span className="rounded bg-amber-50 px-1 py-px text-[10px] text-amber-700">需会员</span>
          ) : null}
        </span>
        {link.access_code ? (
          <span className="mt-0.5 block text-[11px] text-ink-400">提取码 {link.access_code}</span>
        ) : link.note ? (
          <span className="mt-0.5 block truncate text-[11px] text-ink-400">{link.note}</span>
        ) : null}
      </span>
      {link.status === "dead" ? (
        <span className="shrink-0 text-[11.5px] text-ink-400">失效</span>
      ) : (
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary shrink-0 px-3 py-1.5 text-[12px]"
        >
          打开
        </a>
      )}
    </div>
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PageHero
        lines={[
          { text: `${product.name} ${release.version}` },
          { text: releaseSummary(release), dim: true },
        ]}
        subtitle={
          <>
            约 {formatBytes(release.size_bytes)} · {usable} 个来源当前可用
            <br />
            {release.sha256 ? "含官方 SHA-256 校验码" : "校验码待补充，下载后请自行核对"}
          </>
        }
      />

      <div className="container-flow pb-20 pt-10">
        <nav
          className="mb-6 flex flex-wrap items-center justify-center gap-1.5 text-[12px] text-ink-400"
          aria-label="面包屑"
        >
          <Link href="/" className="transition-colors hover:text-amethyst-500">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <Link href={familyHref(product.family)} className="transition-colors hover:text-amethyst-500">
            {family.name}
          </Link>
          <ChevronRight className="size-3" />
          <Link href={productHref(product.slug)} className="transition-colors hover:text-amethyst-500">
            {product.name}
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-ink-600">{release.version}</span>
        </nav>

        <div className="mx-auto max-w-[540px]">
          <div className="download-card">
            <div className="px-5 pb-4 pt-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12px] text-ink-400">文件名</p>
                  <p className="mt-1 break-all font-mono text-[12px] leading-5 text-ink-900">
                    {release.filename}
                  </p>
                </div>
                <CopyButton value={release.filename} compact label="复制文件名" />
              </div>
            </div>

            <dl>
              <div className="meta-row">
                <dt>SHA-256</dt>
                <dd>
                  {release.sha256 ? (
                    <span className="font-mono text-[11px]">{release.sha256}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <TriangleAlert className="size-3" />
                      未收录 · 待补充
                    </span>
                  )}
                </dd>
              </div>
              <div className="meta-row">
                <dt>体积</dt>
                <dd>≈ {formatBytes(release.size_bytes)}</dd>
              </div>
              <div className="meta-row">
                <dt>版本</dt>
                <dd>
                  {release.version} · {release.build} · {release.channel}
                </dd>
              </div>
              <div className="meta-row">
                <dt>版本通道</dt>
                <dd>{release.edition}</dd>
              </div>
              <div className="meta-row">
                <dt>架构 / 语言</dt>
                <dd>
                  {release.arch} · {release.language_name}（{release.language}）
                </dd>
              </div>
              <div className="meta-row">
                <dt>发布日期</dt>
                <dd>{formatDate(release.release_date)}</dd>
              </div>
              <div className="meta-row">
                <dt>支持终止</dt>
                <dd>{release.eol ? formatDate(release.eol) : "以官方公告为准"}</dd>
              </div>
              {release.notes ? (
                <div className="meta-row">
                  <dt>安装说明</dt>
                  <dd className="text-[11.5px] leading-5 text-ink-600">{release.notes}</dd>
                </div>
              ) : null}
            </dl>

            {release.sha256 ? (
              <div className="flex flex-wrap items-center gap-2 px-5 py-3">
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] text-emerald-700">
                  <ShieldCheck className="size-3.5" />
                  官方校验码已收录
                </span>
                <CopyButton value={release.sha256} compact label="复制 SHA-256" />
              </div>
            ) : null}

            <div className="border-t border-[#f0eff8] px-5 py-4">
              <p className="text-[12px] font-semibold text-amethyst-500">
                无需会员 · {groups.free.length} 个来源
              </p>
              <div className="mt-3 space-y-2">{groups.free.map(linkRow)}</div>

              {groups.member.length ? (
                <>
                  <p className="mt-5 text-[12px] font-semibold text-amethyst-500">
                    适合已有会员 · {groups.member.length} 个来源
                  </p>
                  <div className="mt-3 space-y-2">{groups.member.map(linkRow)}</div>
                </>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a
                  href={release.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amethyst-500 hover:underline"
                >
                  厂商官方页面
                  <ExternalLink className="size-3.5" />
                </a>
                <Link href="/status/" className="text-[12px] text-ink-400 hover:text-amethyst-500">
                  链接巡检状态
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-amethyst-100 bg-amethyst-50/60 px-5 py-4">
            <p className="text-[12px] font-semibold text-amethyst-600">下载后先校验</p>
            <p className="mt-1 text-[11.5px] leading-5 text-ink-400">
              在命令行执行下面任意一条，输出的哈希与上方 SHA-256 完全一致才说明文件未被篡改。
            </p>
            <div className="mt-3 space-y-2">
              {(
                [
                  ["Windows", cmd.windows],
                  ["macOS", cmd.macos],
                  ["Linux", cmd.linux],
                ] as const
              ).map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-center gap-2 rounded-xl bg-white px-3 py-2"
                >
                  <span className="w-14 shrink-0 text-[11px] text-ink-400">{label}</span>
                  <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[10px] text-ink-900">
                    {value}
                  </code>
                  <CopyButton value={value} compact label={`复制 ${label} 校验命令`} />
                </div>
              ))}
            </div>
          </div>

          {others.length ? (
            <div className="mt-10">
              <p className="text-center text-[11.5px] text-ink-400">
                {product.name} 的其他版本
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {others.map((item) => (
                  <Link
                    key={item.id}
                    href={`/release/${item.id}/`}
                    className="rounded-full border-2 border-amethyst-300 px-3.5 py-1.5 text-[12.5px] text-amethyst-600 transition-colors hover:bg-amethyst-50"
                  >
                    {item.version} · {item.arch}
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
