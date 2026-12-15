import type { Metadata } from "next";
import Link from "next/link";
import { Activity, AlertTriangle, CheckCircle2, Clock3, RefreshCw } from "lucide-react";
import {
  formatDate,
  getLinkSummary,
  getRelease,
  getProduct,
  lastCheckedAt,
  links,
  providers,
  releaseTitle,
} from "@/lib/data";
import { LinkStatusBadge } from "@/components/status-badge";
import { ProviderChip } from "@/components/provider-chip";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "链接巡检状态",
  description: `${SITE.name} 的下载链接健康度看板：每周自动探测网盘分享页有效性，标记可用、待巡检与已失效的链接。`,
  alternates: { canonical: "/status/" },
};

export default function StatusPage() {
  const summary = getLinkSummary();
  const checked = lastCheckedAt();

  const byProvider = providers.map((provider) => {
    const items = links.filter((l) => l.provider === provider.id);
    const active = items.filter((l) => l.status === "active").length;
    const dead = items.filter((l) => l.status === "dead").length;
    const unchecked = items.filter((l) => l.status === "unchecked").length;
    const latest = items
      .map((l) => l.last_checked_at)
      .filter((d): d is string => Boolean(d))
      .sort()
      .pop();
    return { provider, total: items.length, active, dead, unchecked, latest };
  });

  const deadLinks = links.filter((l) => l.status === "dead");

  const stats = [
    { label: "可用链接", value: summary.active, icon: CheckCircle2, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "待巡检", value: summary.unchecked, icon: Clock3, tone: "text-amber-600 dark:text-amber-400" },
    { label: "已失效", value: summary.dead, icon: AlertTriangle, tone: "text-rose-600 dark:text-rose-400" },
    { label: "链接总数", value: links.length, icon: Activity, tone: "text-zinc-500 dark:text-zinc-400" },
  ];

  return (
    <div className="container-page max-w-5xl pt-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-zinc-900 dark:text-white">
            链接巡检状态
          </h1>
          <p className="mt-2 max-w-2xl text-[13px] leading-6 text-zinc-500 dark:text-zinc-400">
            巡检脚本每周探测网盘分享页是否仍然有效，结果写入数据文件并触发站点重新构建。
            失效链接不会被自动替换，而是标记出来等待人工补档。
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-[11.5px] text-zinc-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-400">
          <RefreshCw className="size-3.5" />
          最近巡检 {formatDate(checked)}
        </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-white/10 dark:bg-white/[0.035]"
          >
            <s.icon className={`size-4 ${s.tone}`} />
            <div className="mt-2 text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              {s.value}
            </div>
            <div className="mt-0.5 text-[11.5px] text-zinc-400 dark:text-zinc-500">{s.label}</div>
          </div>
        ))}
      </div>

      <section className="mt-10">
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
          按下载源统计
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white dark:border-white/10 dark:bg-white/[0.03]">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-100 bg-zinc-50/80 text-[11px] font-medium uppercase tracking-[0.1em] text-zinc-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-500">
                <th className="px-4 py-2.5 font-medium">下载源</th>
                <th className="px-4 py-2.5 text-right font-medium">链接数</th>
                <th className="px-4 py-2.5 text-right font-medium">可用</th>
                <th className="px-4 py-2.5 text-right font-medium">待巡检</th>
                <th className="px-4 py-2.5 text-right font-medium">失效</th>
                <th className="px-4 py-2.5 text-right font-medium">最后探测</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.07]">
              {byProvider.map((row) => (
                <tr key={row.provider.id} className="text-[12.5px]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <ProviderChip provider={row.provider} />
                      <span className="text-zinc-700 dark:text-zinc-200">{row.provider.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-zinc-500 dark:text-zinc-400">{row.total}</td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                    {row.active}
                  </td>
                  <td className="px-4 py-3 text-right text-amber-600 dark:text-amber-400">
                    {row.unchecked}
                  </td>
                  <td className="px-4 py-3 text-right text-rose-600 dark:text-rose-400">
                    {row.dead}
                  </td>
                  <td className="px-4 py-3 text-right text-zinc-400 dark:text-zinc-500">
                    {formatDate(row.latest)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
          待处理：已失效的链接
        </h2>
        <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
          以下链接在最近一次探测中返回失效，页面已自动标注，建议优先使用同版本的其他来源。
        </p>
        {deadLinks.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-5 py-10 text-center text-[13px] text-zinc-400 dark:border-white/10 dark:bg-white/[0.03]">
            当前没有失效链接 🎉
          </div>
        ) : (
          <div className="mt-4 grid gap-2.5">
            {deadLinks.map((link) => {
              const release = getRelease(link.release_id);
              const product = release ? getProduct(release.product_slug) : undefined;
              return (
                <div
                  key={link.id}
                  className="flex flex-col gap-2 rounded-xl border border-rose-200/60 bg-rose-50/40 p-3.5 sm:flex-row sm:items-center dark:border-rose-400/20 dark:bg-rose-500/[0.06]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {release ? (
                        <Link
                          href={`/release/${release.id}/`}
                          className="text-[13px] font-semibold text-zinc-800 hover:text-brand-600 dark:text-zinc-100 dark:hover:text-brand-300"
                        >
                          {releaseTitle(release)}
                        </Link>
                      ) : (
                        <span className="text-[13px] text-zinc-700">{link.release_id}</span>
                      )}
                      <LinkStatusBadge status={link.status} />
                      {product ? (
                        <span className="text-[11px] text-zinc-400">{product.vendor}</span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      {link.note ?? "链接不可访问"}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <ProviderChip provider={link.provider} />
                    <span className="text-[11px] text-zinc-400">
                      {formatDate(link.last_checked_at)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-10 rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-white/10 dark:bg-white/[0.035]">
        <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">巡检是怎么跑的</h2>
        <ol className="mt-3 space-y-2 text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">
          <li>
            <span className="mono mr-2 text-brand-600 dark:text-brand-400">01</span>
            GitHub Actions 按计划触发，运行 <code className="mono">scripts/check_links.py</code>。
          </li>
          <li>
            <span className="mono mr-2 text-brand-600 dark:text-brand-400">02</span>
            脚本请求每个网盘分享页，判断是否返回正常标题 / 文件列表，或命中失效关键字。
          </li>
          <li>
            <span className="mono mr-2 text-brand-600 dark:text-brand-400">03</span>
            结果写回 <code className="mono">data/links.json</code> 的 status 与 last_checked_at 字段。
          </li>
          <li>
            <span className="mono mr-2 text-brand-600 dark:text-brand-400">04</span>
            commit 触发 Cloudflare Pages 重建，页面上的状态标签随之更新。
          </li>
        </ol>
        <p className="mt-4 text-[11.5px] leading-5 text-zinc-400 dark:text-zinc-500">
          探测仅针对分享页可访问性，不代表文件内容完整；下载后请始终用 SHA-256 校验。
        </p>
      </section>
    </div>
  );
}
