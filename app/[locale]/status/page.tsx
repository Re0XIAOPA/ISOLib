import type { Metadata } from "next";
import Link from "next/link";
import {
  getLinkSummary,
  getProduct,
  getRelease,
  lastCheckedAt,
  links,
  localizedProduct,
  productPath,
  providers,
  providerLabel,
  releasePath,
  shaAudit,
} from "@/lib/data";
import { isLocale, localeHref, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { ProviderBadge } from "@/components/provider-icon";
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

const stamp = (value?: string | null) => (value ? value.replace("T", " ").slice(0, 16) : "—");

export default async function StatusPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale: Locale = isLocale(raw) ? raw : "cn";
  const dict = t(locale);
  const summary = getLinkSummary();
  const checked = lastCheckedAt();
  const audit = shaAudit();

  const providerRows = providers.map((provider) => {
    const items = links.filter((l) => l.provider === provider.id);
    return {
      id: provider.id,
      kind: provider.kind,
      name: providerLabel(provider.id, locale),
      active: items.filter((l) => l.status === "active").length,
      unchecked: items.filter((l) => l.status === "unchecked").length,
      dead: items.filter((l) => l.status === "dead").length,
      latest: items
        .map((l) => l.last_checked_at)
        .filter((d): d is string => Boolean(d))
        .sort()
        .pop(),
    };
  });

  const providerTables = [
    {
      key: "mirrors",
      title: dict.status.mirrorTitle,
      note: dict.status.mirrorNote,
      rows: providerRows.filter((row) => row.kind === "mirror" || row.kind === "official"),
    },
    {
      key: "p2p",
      title: locale === "cn" ? "P2P 来源（ED2K / BT）" : "P2P sources (ED2K / BT)",
      note:
        locale === "cn"
          ? "ED2K 与磁力链接无法通过 HTTP 探测真实做种情况；巡检只校验协议格式、文件大小与哈希字段是否合法。"
          : "ED2K and magnet availability cannot be probed over HTTP; the check validates protocol syntax, size and hash fields only.",
      rows: providerRows.filter((row) => row.kind === "p2p"),
    },
    {
      key: "cloud",
      title: dict.status.cloudTitle,
      note: dict.status.cloudNote,
      rows: providerRows.filter((row) => row.kind === "pansite"),
    },
  ];

  const deadList = links
    .filter((l) => l.status === "dead")
    .map((link) => {
      const release = getRelease(link.release_id);
      const product = release ? getProduct(release.product_slug) : undefined;
      const name = product ? localizedProduct(product, locale).name : "";
      return {
        link,
        title: `${name} ${release?.version ?? ""}`.trim(),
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
            { label: dict.status.stats[0], value: summary.active },
            { label: dict.status.stats[1], value: summary.unchecked },
            { label: dict.status.stats[2], value: summary.dead },
            { label: dict.status.stats[3], value: links.length },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border-[1.5px] border-amethyst-100 bg-amethyst-50/40 px-4 py-4 text-center"
            >
              <p className="text-[1.875rem] font-extrabold leading-none text-amethyst-700">{item.value}</p>
              <p className="mt-2 text-[0.875rem] font-medium text-ink-400">{item.label}</p>
            </div>
          ))}
        </div>

        {providerTables.map((section) => (
          <div key={section.key}>
            <p className="group-divider">{section.title}</p>
            <div className="overflow-hidden rounded-xl border-[1.5px] border-amethyst-100">
              <table className="w-full text-[1rem]">
                <thead>
                  <tr className="bg-amethyst-50/70 text-ink-400">
                    {dict.status.table.map((head) => (
                      <th key={head} className="px-3 py-2.5 text-left font-normal last:text-right">
                        {head}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {section.rows.map((row) => (
                    <tr key={row.id} className="border-t border-amethyst-50">
                      <td className="px-3 py-2.5 font-medium text-ink-900">{row.name}</td>
                      <td className="px-3 py-2.5 text-emerald-600">{row.active}</td>
                      <td className="px-3 py-2.5 text-amber-600">{row.unchecked}</td>
                      <td className="px-3 py-2.5 text-rose-600">{row.dead}</td>
                      <td className="px-3 py-2.5 text-right text-ink-400">
                        {row.latest ? stamp(row.latest) : dict.status.never}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-[0.875rem] leading-6 text-ink-400">{section.note}</p>
          </div>
        ))}

        {/* 校验码覆盖：哪些产品还有镜像没补 SHA-256 / SHA-512 */}
        <p className="group-divider">
          {locale === "cn"
            ? `已登记校验码 · ${audit.total - audit.missing} / ${audit.total}`
            : `Checksum collected · ${audit.total - audit.missing} / ${audit.total}`}
        </p>
        {audit.rows.length ? (
          <div className="overflow-hidden rounded-xl border-[1.5px] border-amethyst-100">
            <table className="w-full text-[1rem]">
              <thead>
                <tr className="bg-amethyst-50/70 text-ink-400">
                  <th className="px-3 py-2.5 text-left font-normal">
                    {locale === "cn" ? "产品" : "Product"}
                  </th>
                  <th className="px-3 py-2.5 text-right font-normal">
                    {locale === "cn" ? "待补校验码" : "Missing"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {audit.rows.map((row) => (
                  <tr key={row.slug} className="border-t border-amethyst-50">
                    <td className="px-3 py-2.5 font-medium text-ink-900">
                      <Link href={localeHref(locale, productPath(row.slug))} className="hover:underline">
                        {row.name}
                      </Link>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-amber-600">{row.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-xl bg-amethyst-50 px-4 py-5 text-center text-[0.875rem] text-ink-400">
            {locale === "cn" ? "全部镜像都已登记校验码。" : "Every image has a checksum."}
          </p>
        )}
        <p className="mt-3 text-[0.875rem] leading-6 text-ink-400">
          {locale === "cn"
            ? `${audit.missing} 表示没有缺失；其中 ${audit.sha512Only} 个发行版官方仅提供 SHA-512，不算缺失，但不能直接按 SHA-256 比对。`
            : `${audit.missing} means no checksum is missing; ${audit.sha512Only} releases publish SHA-512 only, which does not count as missing but cannot be compared against SHA-256.`}
        </p>

        <p className="group-divider">{dict.status.deadTitle(deadList.length)}</p>
        {deadList.length ? (
          <div className="space-y-2.5">
            {deadList.map((item) => (
              <Link key={item.link.id} href={item.href} className="option-pill">
                <ProviderBadge provider={item.link.provider} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{item.title}</span>
                  <span className="mt-0.5 block text-[0.9375rem] text-ink-400">
                    {providerLabel(item.link.provider, locale)} ·{" "}
                    {item.link.last_checked_at ? stamp(item.link.last_checked_at) : dict.status.never}
                  </span>
                </span>
                <span className="badge-latest bg-rose-500!">{dict.status.stats[2]}</span>
              </Link>
            ))}
          </div>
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
