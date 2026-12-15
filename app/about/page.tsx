import type { Metadata } from "next";
import Link from "next/link";
import { getStats, lastCheckedAt, formatDate } from "@/lib/data";
import { PageHero } from "@/components/page-hero";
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
      "体积统一以 ≈ 展示，取自官方页面标注或按文件大小换算。",
    ],
  },
  {
    title: "为什么分会员与免会员",
    paragraphs: [
      "国内网盘普遍对非会员限速。与其指定一个「主盘」强迫所有人注册，不如把多个来源都列出来，由你根据自己已有的会员选择。",
      "官方直链、BT 种子与 eD2k 始终免费；123 云盘、光鸭等在不限速额度内也可直接下载；夸克、百度、迅雷更适合已有会员的用户。",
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
    ],
  },
];

export default function AboutPage() {
  const stats = getStats();
  const checked = lastCheckedAt();

  return (
    <>
      <PageHero
        lines={[{ text: "关于 ISOLib" }]}
        subtitle={
          <>
            {stats.releases} 个版本 · {stats.links} 条链接 · {stats.products} 个产品
            <br />
            {checked ? `链接状态最近更新于 ${formatDate(checked)}` : "索引与巡检自建站起持续维护"}
          </>
        }
      />

      <div className="container-flow pb-20 pt-12">
        <div className="mx-auto max-w-[600px] space-y-4">
          {blocks.map((block, index) => (
            <section
              key={block.title}
              className="rounded-2xl border border-amethyst-100 bg-white px-5 py-5"
            >
              <div className="flex items-center gap-2.5">
                <span className="grid size-6 place-items-center rounded-lg bg-amethyst-50 font-mono text-[11px] text-amethyst-500">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h2 className="text-[14px] font-semibold text-amethyst-600">{block.title}</h2>
              </div>
              <div className="mt-3 space-y-2.5 text-[12.5px] leading-6 text-ink-600">
                {block.paragraphs.map((text) => (
                  <p key={text}>{text}</p>
                ))}
              </div>
            </section>
          ))}

          <p className="pt-2 text-center text-[11.5px] leading-5 text-ink-400">
            想直接开始挑？回到 <Link href="/" className="text-amethyst-500 hover:underline">首页的分步向导</Link>
            ，或查看 <Link href="/status/" className="text-amethyst-500 hover:underline">链接巡检状态</Link>。
          </p>
        </div>
      </div>
    </>
  );
}
