import type { Metadata } from "next";
import Link from "next/link";
import { getLinkSummary, getProduct, getRelease, lastCheckedAt, links, localizedProduct, providers, providerLabel } from "@/lib/data";
import { isLocale, localeHref, t, type Locale } from "@/lib/i18n";
import { ContentPage } from "@/components/content-page";
import { ProviderBadge } from "@/components/provider-icon";
import { ArrowRight, ListFilter } from "lucide-react";
import { SITE } from "@/lib/site";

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
    title: locale === "cn" ? "链接巡检状态" : "Link status",
    description:
      locale === "cn"
        ? `${SITE.name} 的下载链接健康度看板：定期自动探测网盘分享页有效性，标记可用、待巡检与已失效的链接。`
        : `${SITE.name} link health dashboard: share pages are probed on a schedule and marked alive, pending or dead.`,
    alternates: {
      canonical: `/${locale}/status/`,
      languages: { "zh-CN": "/cn/status/", en: "/en/status/" },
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

  const byProvider = providers.map((provider) => {
    const items = links.filter((l) => l.provider === provider.id);
    return {
      id: provider.id,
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

  const deadList = links
    .filter((l) => l.status === "dead")
    .map((link) => {
      const release = getRelease(link.release_id);
      const product = release ? getProduct(release.product_slug) : undefined;
      const name = product ? localizedProduct(product, locale).name : "";
      return {
        link,
        title: `${name} ${release?.version ?? ""}`.trim(),
        href: release ? localeHref(locale, `release/${release.id}/`) : localeHref(locale),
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
        <Link
          href={localeHref(locale, "status/all/")}
          className="group mb-8 flex items-center gap-4 rounded-xl border-[1.5px] border-amethyst-100 bg-white px-5 py-4 transition-colors hover:border-amethyst-300 hover:bg-amethyst-50/40"
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amethyst-50 text-amethyst-600">
            <ListFilter className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[1.0625rem] font-semibold text-ink-900">{dict.status.viewAll}</span>
            <span className="mt-0.5 block text-[0.875rem] leading-6 text-ink-400">{dict.status.viewAllHint}</span>
          </span>
          <ArrowRight className="size-5 shrink-0 text-amethyst-500 transition-transform group-hover:translate-x-0.5" />
        </Link>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: dict.status.stats[0], value: summary.active },
            { label: dict.status.stats[1], value: summary.unchecked },
            { label: dict.status.stats[2], value: summary.dead },
            { label: dict.status.stats[3], value: links.length },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border-[1.5px] border-[#e2e8f6] bg-amethyst-50/40 px-4 py-4 text-center"
            >
              <p className="text-[1.875rem] font-extrabold leading-none text-amethyst-700">{item.value}</p>
              <p className="mt-2 text-[0.875rem] font-medium text-ink-400">{item.label}</p>
            </div>
          ))}
        </div>

        <p className="group-divider">{dict.status.byProvider}</p>
        <div className="overflow-hidden rounded-xl border-[1.5px] border-[#e2e8f6]">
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
              {byProvider.map((row) => (
                <tr key={row.id} className="border-t border-[#eff5fb]">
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
          <Link href={localeHref(locale, "about/")} className="text-[0.8125rem] text-amethyst-600 hover:underline">
            {dict.status.aboutLink}
          </Link>
        </p>
      </div>
    </ContentPage>
  );
}
