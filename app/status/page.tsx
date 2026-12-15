import type { Metadata } from "next";
import Link from "next/link";
import { getLinkSummary, getProduct, getRelease, lastCheckedAt, links, providers } from "@/lib/data";
import { PageHero } from "@/components/page-hero";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "链接巡检状态",
  description: `${SITE.name} 的下载链接健康度看板：定期自动探测网盘分享页有效性，标记可用、待巡检与已失效的链接。`,
  alternates: { canonical: "/status/" },
};

const stamp = (value?: string) => (value ? value.replace("T", " ").slice(0, 16) : "—");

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

export default function StatusPage() {
  const summary = getLinkSummary();
  const checked = lastCheckedAt();

  const byProvider = providers.map((provider) => {
    const items = links.filter((l) => l.provider === provider.id);
    return {
      id: provider.id,
      name: providerNames[provider.id] ?? provider.name,
      total: items.length,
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
      return {
        link,
        title: `${product?.name ?? ""} ${release?.version ?? ""}`.trim(),
        href: release ? `/release/${release.id}/` : "/",
      };
    });

  return (
    <>
      <PageHero
        lines={[{ text: "链接巡检状态" }]}
        subtitle={
          <>
            {summary.active} 条可用 · {summary.unchecked} 条待巡检 · {summary.dead} 条已失效
            <br />
            {checked ? `最近一次巡检 ${stamp(checked)}` : "等待首轮巡检"}
          </>
        }
      />

      <div className="container-flow pb-20 pt-12">
        <div className="mx-auto max-w-[540px]">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "可用", value: summary.active },
              { label: "待巡检", value: summary.unchecked },
              { label: "已失效", value: summary.dead },
              { label: "链接总数", value: links.length },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border-2 border-amethyst-100 bg-amethyst-50/40 px-4 py-4 text-center"
              >
                <p className="text-[22px] font-bold leading-none text-amethyst-600">{item.value}</p>
                <p className="mt-1.5 text-[11px] text-ink-400">{item.label}</p>
              </div>
            ))}
          </div>

          <p className="group-divider">按下载源统计</p>
          <div className="overflow-hidden rounded-2xl border border-amethyst-100">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="bg-amethyst-50/70 text-ink-400">
                  <th className="px-3 py-2 text-left font-normal">来源</th>
                  <th className="px-2 py-2 text-right font-normal">可用</th>
                  <th className="px-2 py-2 text-right font-normal">待巡检</th>
                  <th className="px-2 py-2 text-right font-normal">失效</th>
                  <th className="px-3 py-2 text-right font-normal">最后探测</th>
                </tr>
              </thead>
              <tbody>
                {byProvider.map((row) => (
                  <tr key={row.id} className="border-t border-[#f2f1f9]">
                    <td className="px-3 py-2.5 font-medium text-ink-900">{row.name}</td>
                    <td className="px-2 py-2.5 text-right text-emerald-600">{row.active}</td>
                    <td className="px-2 py-2.5 text-right text-amber-600">{row.unchecked}</td>
                    <td className="px-2 py-2.5 text-right text-rose-600">{row.dead}</td>
                    <td className="px-3 py-2.5 text-right text-ink-400">{stamp(row.latest)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="group-divider">已失效的链接 · {deadList.length}</p>
          {deadList.length ? (
            <div className="space-y-2.5">
              {deadList.map((item) => (
                <Link key={item.link.id} href={item.href} className="option-pill items-center">
                  <span className="size-1.5 shrink-0 rounded-full bg-rose-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{item.title}</span>
                    <span className="mt-0.5 block text-[11.5px] text-ink-400">
                      {providerNames[item.link.provider] ?? item.link.provider} ·{" "}
                      {item.link.last_checked_at ? stamp(item.link.last_checked_at) : "未探测"}
                      {item.link.note ? ` · ${item.link.note}` : ""}
                    </span>
                  </span>
                  <span className="badge-latest bg-rose-500">已失效</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-amethyst-50 px-4 py-4 text-center text-[12.5px] text-ink-400">
              当前没有标记为失效的链接。
            </p>
          )}

          <p className="group-divider">巡检是怎么跑的</p>
          <ol className="space-y-2.5 text-[12px] leading-6 text-ink-600">
            {[
              "GitHub Actions 按周定时运行 scripts/check_links.py。",
              "脚本并发请求每个分享页，按关键字与状态码判断是否仍可访问。",
              "结果写回 data/links.json 的 status 与 last_checked_at。",
              "提交触发 Cloudflare Pages 重新构建，页面上的状态即时更新。",
            ].map((text, index) => (
              <li key={index} className="flex gap-3 rounded-xl bg-amethyst-50/60 px-3.5 py-2.5">
                <span className="font-mono text-[11px] text-amethyst-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">{text}</span>
              </li>
            ))}
          </ol>

          <p className="mt-6 text-center text-[11.5px] leading-5 text-ink-400">
            巡检只确认分享页能否打开，不代表文件内容未被替换；下载后请用上方 SHA-256 自行校验。
          </p>
          <p className="mt-2 text-center">
            <Link href="/about/" className="text-[11.5px] text-amethyst-500 hover:underline">
              了解数据来源与免责说明
            </Link>
          </p>
        </div>
      </div>
    </>
  );
}
