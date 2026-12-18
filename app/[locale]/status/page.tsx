import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, TriangleAlert } from "lucide-react";
import {
  getLinkSummary,
  getProduct,
  getProductReleases,
  getProvider,
  getRelease,
  lastCheckedAt,
  links,
  localizedProduct,
  products,
  providerLabel,
  providers,
  releasePath,
  shaAudit,
} from "@/lib/data";
import {
  editionLabel,
  isLocale,
  languageLabel,
  localeHref,
  t,
  versionLabel,
  type Locale,
} from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { ProviderBadge } from "@/components/provider-icon";
import {
  ExpandableList,
  StatusTables,
  type StatusTableRow,
  type StatusTableSection,
} from "@/components/status-tables";
import { StatusBadge } from "@/components/status-badge";
import { cn } from "@/lib/utils";
import { SITE } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return [{ locale: "cn" }, { locale: "en" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  return {
    title: locale === "cn" ? "巡检状态" : "Check status",
    description:
      locale === "cn"
        ? `${SITE.name} 的下载链接健康度看板：定期自动探测网盘分享页有效性，标记可用、待巡检与已失效的链接，并汇总校验码登记情况。`
        : `${SITE.name} link health dashboard: share pages are probed on a schedule and marked alive, pending or dead, with a checksum coverage table.`,
    alternates: {
      canonical: `/${locale}/status`,
      languages: { "zh-CN": "/cn/status", en: "/en/status" },
    },
  };
}

const stamp = (value?: string | null) => (value ? value.replace("T", " ").slice(0, 16) : "");

const isP2PLinkType = (type: string) => type === "ed2k" || type === "magnet" || type === "torrent";

type LinkItem = (typeof links)[number];

function statsOf(items: LinkItem[]) {
  return {
    active: items.filter((l) => l.status === "active").length,
    unchecked: items.filter((l) => l.status === "unchecked").length,
    dead: items.filter((l) => l.status === "dead").length,
    latest: stamp(
      items
        .map((l) => l.last_checked_at)
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop(),
    ),
  };
}

export default async function StatusPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const summary = getLinkSummary();
  const checked = lastCheckedAt();
  const audit = shaAudit();

  // 1 · 官方直链：按产品拆行，名称跳转到该产品官网下载页（微软 / 各 Linux 发行版）
  const officialRows: StatusTableRow[] = products
    .map((product) => {
      const releaseIds = new Set(getProductReleases(product.slug).map((r) => r.id));
      const items = links.filter(
        (l) => l.provider === "official" && releaseIds.has(l.release_id),
      );
      if (!items.length) return null;
      return {
        id: `official-${product.slug}`,
        name: localizedProduct(product, locale).name,
        href: product.official_url,
        ...statsOf(items),
      };
    })
    .filter((row): row is StatusTableRow => Boolean(row));

  // 2 · 镜像站
  const mirrorRows: StatusTableRow[] = providers
    .filter((provider) => provider.kind === "mirror")
    .map((provider) => ({
      id: provider.id,
      name: providerLabel(provider.id, locale),
      href: provider.homepage,
      ...statsOf(links.filter((l) => l.provider === provider.id)),
    }));

  // 3 · 云盘 / 网盘
  const cloudRows: StatusTableRow[] = providers
    .filter((provider) => provider.kind === "pansite")
    .map((provider) => ({
      id: provider.id,
      name: providerLabel(provider.id, locale),
      href: provider.homepage,
      ...statsOf(links.filter((l) => l.provider === provider.id)),
    }));

  // 4 · iTellYou 原版索引：只统计索引页入口（非 P2P 直链），不自动抓取
  const indexProvider = getProvider("itellyou");
  const indexRows: StatusTableRow[] = indexProvider
    ? [
        {
          id: "itellyou-index",
          name: providerLabel("itellyou", locale),
          href: indexProvider.homepage,
          ...statsOf(
            links.filter(
              (l) => l.provider === "itellyou" && !isP2PLinkType(l.link_type),
            ),
          ),
        },
      ]
    : [];

  // 5 · P2P 来源（ED2K / BT）：按实际登记了 P2P 链接的来源行展示
  const p2pLinks = links.filter((l) => isP2PLinkType(l.link_type));
  const p2pRows: StatusTableRow[] = Array.from(new Set(p2pLinks.map((l) => l.provider))).map(
    (providerId) => ({
      id: `p2p-${providerId}`,
      name: providerLabel(providerId, locale),
      href: getProvider(providerId)?.homepage ?? "",
      ...statsOf(p2pLinks.filter((l) => l.provider === providerId)),
    }),
  );

  const sections: StatusTableSection[] = [
    {
      key: "official",
      title: locale === "cn" ? "官方直链" : "Official direct links",
      note:
        locale === "cn"
          ? "按产品列出微软与各 Linux 发行版官方下载入口，仅保留厂商当前提供的版本；点击名称前往对应官网下载页。"
          : "Official download entries from Microsoft and each Linux distribution, kept only for the vendor's current release; click a name to open its official page.",
      rows: officialRows,
    },
    {
      key: "mirrors",
      title: dict.status.mirrorTitle,
      note: dict.status.mirrorNote,
      rows: mirrorRows,
    },
    {
      key: "cloud",
      title: dict.status.cloudTitle,
      note: dict.status.cloudNote,
      rows: cloudRows,
    },
    {
      key: "index",
      title: locale === "cn" ? "iTellYou 原版索引" : "iTellYou original index",
      note:
        locale === "cn"
          ? "由站长手动登记指向 iTellYou 官网的索引页入口；本站不抓取、不搬运其 ED2K / BT 链接，点击名称前往 iTellYou 官网。"
          : "Index pages manually registered by the site owner, pointing to iTellYou. No scraping or rehosting of its ED2K / BT links; click a name to open iTellYou.",
      rows: indexRows,
    },
    {
      key: "p2p",
      title: locale === "cn" ? "P2P 来源（ED2K / BT）" : "P2P sources (ED2K / BT)",
      note:
        locale === "cn"
          ? "ED2K 与磁力链接无法通过 HTTP 探测真实做种情况；巡检只校验协议格式、文件大小与哈希字段是否合法，详情页中为复制链接按钮。"
          : "ED2K and magnet availability cannot be probed over HTTP; the check validates protocol syntax, size and hash fields only. Detail pages offer a copy-link button.",
      rows: p2pRows,
    },
  ];

  // 待补校验码：逐条镜像列出，点击进入对应详情页
  const missingList = products.flatMap((product) =>
    getProductReleases(product.slug)
      .filter((release) => !release.sha256 && !release.sha512)
      .map((release) => ({
        release,
        productName: localizedProduct(product, locale).name,
      })),
  );

  // 不可访问链接：写清产品 / 版本 / 版本类型 / 语言 / 架构 / 文件名 / 来源
  const deadList = links
    .filter((l) => l.status === "dead")
    .map((link) => {
      const release = getRelease(link.release_id);
      const product = release ? getProduct(release.product_slug) : undefined;
      const name = product ? localizedProduct(product, locale).name : "";
      return {
        link,
        release,
        title: release ? `${name} ${versionLabel(locale, release.version)}`.trim() : name,
        detail: release
          ? `${editionLabel(locale, release.edition)} · ${languageLabel(
              locale,
              release.language,
              release.language_name,
            )} · ${release.arch}`
          : "",
        filename: release?.filename ?? "",
        href: release ? localeHref(locale, releasePath(release)) : localeHref(locale),
      };
    });

  return (
    <ContentPage
      title={dict.status.title}
      lead={
        <>
          {dict.status.lead(summary.active, summary.unchecked, summary.dead)}
          <br />
          {checked ? dict.status.checked(stamp(checked)) : dict.status.waiting}
        </>
      }
    >
      <div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: dict.status.stats[0],
              value: summary.active,
              box: "border-emerald-200 bg-emerald-50/70",
              num: "text-emerald-700",
            },
            {
              label: dict.status.stats[1],
              value: summary.unchecked,
              box: "border-amber-200 bg-amber-50/70",
              num: "text-amber-700",
            },
            {
              label: dict.status.stats[2],
              value: summary.dead,
              box: "border-rose-200 bg-rose-50/70",
              num: "text-rose-700",
            },
            {
              label: dict.status.stats[3],
              value: links.length,
              box: "border-sky-200 bg-sky-50/70",
              num: "text-sky-700",
            },
          ].map((item) => (
            <div
              key={item.label}
              className={cn("rounded-xl border-[1.5px] px-4 py-4 text-center", item.box)}
            >
              <p className={cn("text-[1.875rem] font-extrabold leading-none", item.num)}>
                {item.value}
              </p>
              <p className="mt-2 text-[0.875rem] font-medium text-ink-600">{item.label}</p>
            </div>
          ))}
        </div>

        <StatusTables
          sections={sections}
          tableHeads={dict.status.table}
          never={dict.status.never}
          locale={locale}
          initial={8}
          emptyText={locale === "cn" ? "暂无登记的来源。" : "No sources recorded yet."}
        />

        {/* 校验码覆盖：哪些镜像还没补 SHA-256 / SHA-512 */}
        <p className="group-divider">
          {locale === "cn"
            ? `已登记校验码 · ${audit.total - audit.missing} / ${audit.total}`
            : `Checksum collected · ${audit.total - audit.missing} / ${audit.total}`}
        </p>
        {missingList.length ? (
          <ExpandableList locale={locale} initial={12}>
            {missingList.map(({ release, productName }) => (
              <Link
                key={release.id}
                href={localeHref(locale, releasePath(release))}
                className="option-pill items-start"
              >
                <span className="source-icon shrink-0" aria-hidden="true">
                  <TriangleAlert className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {productName} {versionLabel(locale, release.version)}
                  </span>
                  <span className="mt-0.5 block text-[0.875rem] leading-6 text-ink-600">
                    {editionLabel(locale, release.edition)} ·{" "}
                    {languageLabel(locale, release.language, release.language_name)} ·{" "}
                    {release.arch}
                  </span>
                  {release.filename ? (
                    <span className="mt-0.5 block break-all font-mono text-[0.75rem] text-ink-400">
                      {release.filename}
                    </span>
                  ) : null}
                </span>
                <ChevronRight className="size-4 shrink-0 text-ink-400" />
              </Link>
            ))}
          </ExpandableList>
        ) : (
          <p className="rounded-xl bg-amethyst-50 px-4 py-5 text-center text-[0.875rem] text-ink-400">
            {locale === "cn" ? "全部镜像都已登记校验码。" : "Every image has a checksum."}
          </p>
        )}
        <p className="mt-3 text-[0.875rem] leading-6 text-ink-400">
          {locale === "cn"
            ? `${audit.sha512Only} 个发行版官方仅提供 SHA-512，已计入已登记校验码，但不能直接按 SHA-256 比对。`
            : `${audit.sha512Only} releases publish SHA-512 only; they are counted as recorded but cannot be compared against SHA-256.`}
        </p>

        <p className="group-divider">{dict.status.deadTitle(deadList.length)}</p>
        {deadList.length ? (
          <ExpandableList locale={locale} initial={10}>
            {deadList.map((item) => (
              <Link
                key={item.link.id}
                href={item.href}
                className="option-pill items-start"
              >
                <ProviderBadge provider={item.link.provider} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{item.title}</span>
                  {item.detail ? (
                    <span className="mt-0.5 block text-[0.875rem] leading-6 text-ink-600">
                      {item.detail}
                    </span>
                  ) : null}
                  {item.filename ? (
                    <span className="mt-0.5 block break-all font-mono text-[0.75rem] text-ink-400">
                      {item.filename}
                    </span>
                  ) : null}
                  <span className="mt-0.5 block text-[0.8125rem] text-ink-400">
                    {providerLabel(item.link.provider, locale)} ·{" "}
                    {item.link.last_checked_at ? stamp(item.link.last_checked_at) : dict.status.never}
                  </span>
                </span>
                <StatusBadge tone="danger" dot>{dict.status.stats[2]}</StatusBadge>
                <ChevronRight className="size-4 shrink-0 text-ink-400" />
              </Link>
            ))}
          </ExpandableList>
        ) : (
          <p className="rounded-xl bg-amethyst-50 px-4 py-5 text-center text-[0.875rem] text-ink-400">
            {dict.status.noneDead}
          </p>
        )}

        <p className="group-divider">{dict.status.mechanism}</p>
        <ol className="space-y-2.5">
          {dict.status.steps.map((text, index) => (
            <li key={index} className="flex gap-3 rounded-xl bg-amethyst-50/60 px-5 py-4 text-[1rem] leading-7 text-ink-600">
              <span className="font-mono text-[0.75rem] text-amethyst-500">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">{text}</span>
            </li>
          ))}
        </ol>

        <p className="mt-8 text-center text-[0.875rem] leading-6 text-ink-400">{dict.status.note}</p>
        <p className="mt-2 text-center">
          <Link href={localeHref(locale, "about")} className="text-[0.8125rem] text-amethyst-600 hover:underline">
            {dict.status.aboutLink}
          </Link>
        </p>
      </div>
    </ContentPage>
  );
}