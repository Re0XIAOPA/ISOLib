import type { Metadata } from "next";
import Link from "next/link";
import { getStats, lastCheckedAt, formatDate } from "@/lib/data";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "关于与免责声明",
  description: `${SITE.name} 是什么、镜像信息从哪里来、为什么不做文件托管，以及版权与免责说明。`,
  alternates: { canonical: "/about/" },
};

const blocks: { title: string; paragraphs: string[] }[] = [
  {
    title: "这是什么",
    paragraphs: [
      `${SITE.name} 是一个系统镜像索引站。它不做文件托管，也不做下载加速，只负责把「哪个版本能下、文件叫什么、校验码是多少、有哪些来源」整理清楚。`,
      "镜像本体始终存放在厂商服务器或第三方网盘里，本站只记录官方公布的文件信息，以及公开分享的网盘链接。",
    ],
  },
  {
    title: "信息从哪里来",
    paragraphs: [
      "版本号、文件名、发布日期与 SHA-256 校验码均来自厂商官方页面或官方校验文件（例如 Ubuntu 的 SHA256SUMS、Rocky 的 CHECKSUM）。未能在官方渠道核实的字段会明确标注为「未收录 / 待补充」，不会用猜测值填充。",
      "体积统一以 ≈ 展示，取自官方页面标注或按文件大小换算，保留一位到两位小数。",
    ],
  },
  {
    title: "链接为什么分会员与免会员",
    paragraphs: [
      "国内网盘普遍对非会员限速。与其指定一个「主盘」强迫所有人注册，不如把多个来源都列出来，由你根据自己已有的会员选择。",
      "官方直链、BT 种子与 eD2k 始终免费；123 云盘、光鸭等在不限速额度内也可直接下载；夸克、百度、迅雷则更适合已有会员的用户。",
    ],
  },
  {
    title: "链接失效怎么处理",
    paragraphs: [
      "巡检脚本按周期探测分享页，发现失效会把状态改为「已失效」，但不会自动替换成来源不明的链接——那正是镜像站最容易出安全问题的地方。",
      "失效链接会保留在页面上并标注，等待人工重新上传后更新；新补的链接先标记为「待巡检」，验证通过后再转为「可用」。",
    ],
  },
  {
    title: "版权与免责",
    paragraphs: [
      "Windows、Office 等商业软件的版权归 Microsoft 所有，Linux 发行版归各自社区或基金会所有。本站不主张任何镜像文件的版权，也不提供激活、破解或绕过授权的方法。",
      "所有链接均指向第三方公开分享页，本站无法保证其内容完整性、可用性与合法性。请在下载后使用 SHA-256 校验，并自行判断来源是否符合你的使用场景与授权条件。",
      "因使用本站信息造成的任何数据丢失、系统损坏或授权纠纷，本站不承担责任。",
    ],
  },
];

export default function AboutPage() {
  const stats = getStats();

  return (
    <div className="container-page max-w-3xl pt-14">
      <h1 className="text-[28px] font-semibold tracking-tight text-zinc-900 dark:text-white">
        关于 {SITE.name}
      </h1>
      <p className="mt-3 text-[14px] leading-7 text-zinc-500 dark:text-zinc-400">
        {SITE.name} 是一个纯索引的系统镜像站：不存文件、不做主盘、不弹广告，
        只把版本信息与多个下载来源整理在一起，让你少绕几步。
      </p>

      <div className="mt-6 flex flex-wrap gap-2 text-[11.5px]">
        {[
          `${stats.releases} 个版本`,
          `${stats.links} 条链接`,
          `${stats.providers} 个下载源`,
          `最近巡检 ${formatDate(lastCheckedAt())}`,
        ].map((t) => (
          <span
            key={t}
            className="rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-zinc-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400"
          >
            {t}
          </span>
        ))}
      </div>

      <div className="mt-10 space-y-8">
        {blocks.map((block) => (
          <section key={block.title}>
            <h2 className="text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              {block.title}
            </h2>
            <div className="mt-2.5 space-y-3">
              {block.paragraphs.map((p) => (
                <p key={p} className="text-[13.5px] leading-7 text-zinc-600 dark:text-zinc-400">
                  {p}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-zinc-200/80 bg-white p-5 dark:border-white/10 dark:bg-white/[0.035]">
        <h2 className="text-[14px] font-semibold text-zinc-900 dark:text-white">技术实现</h2>
        <p className="mt-2 text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">
          Next.js 15 静态导出 + Tailwind CSS，数据以 JSON 形式随仓库版本管理，构建时生成全部页面与
          Pagefind 索引；链接巡检由 GitHub Actions 定期执行，托管在 Cloudflare Pages。
          没有数据库、没有服务端运行时，页面打开速度接近纯静态。
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/status/"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12px] text-zinc-600 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
          >
            查看巡检状态
          </Link>
          <Link
            href="/search/"
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12px] text-zinc-600 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300"
          >
            搜索镜像
          </Link>
        </div>
      </section>

      <p className="mt-10 text-[11.5px] text-zinc-400 dark:text-zinc-500">
        数据更新：{SITE.updatedAt} · 站点域名：{SITE.domain}
      </p>
    </div>
  );
}
