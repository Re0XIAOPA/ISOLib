import Link from "next/link";
import {
  ArrowRight,
  Fingerprint,
  Layers,
  RefreshCw,
  ServerOff,
  Sparkles,
} from "lucide-react";
import {
  families,
  getFeaturedProducts,
  getLatestRelease,
  getStats,
  lastCheckedAt,
  formatDate,
} from "@/lib/data";
import { FamilyCard } from "@/components/family-card";
import { ReleaseCard } from "@/components/release-card";
import { SearchBar } from "@/components/search-bar";
import { Badge } from "@/components/ui/badge";

export default function HomePage() {
  const stats = getStats();
  const featured = getFeaturedProducts()
    .map((p) => ({ product: p, release: getLatestRelease(p.slug) }))
    .filter((item) => item.release);

  const hot = ["windows-11", "windows-10", "ubuntu", "office-2021"]
    .map((slug) => featured.find((f) => f.product.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <>
      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden pb-10 pt-14 sm:pt-20">
        <div className="bg-grid pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px]" />
        <div className="container-page relative">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-white/70 px-3.5 py-1.5 text-[12px] font-medium text-brand-700 shadow-[0_4px_14px_-10px_rgb(90_72_232/0.6)] backdrop-blur dark:border-brand-400/25 dark:bg-brand-500/10 dark:text-brand-200">
              <Sparkles className="size-3.5" />
              {stats.releases} 个镜像版本 · {stats.links} 条下载链接 · {stats.providers} 个下载源
            </div>

            <h1 className="mt-6 text-balance text-[clamp(2rem,5.2vw,3.5rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-zinc-900 dark:text-white">
              需要的系统镜像
              <br />
              <span className="text-gradient">几秒钟</span>找到能下的链接
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-[14.5px] leading-7 text-zinc-500 dark:text-zinc-400">
              收录 Windows、Linux 与 Office 的官方镜像信息、SHA-256 校验码，
              以及多家网盘的镜像备份。按会员状态分组展示，失效链接自动标注。
            </p>

            <div className="mx-auto mt-8 max-w-2xl">
              <SearchBar large />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[12px] text-zinc-400 dark:text-zinc-500">
              <span>热门：</span>
              {hot.map((item) => (
                <Link
                  key={item!.product.slug}
                  href={`/product/${item!.product.slug}/`}
                  className="rounded-full border border-zinc-200/80 bg-white/60 px-2.5 py-1 text-zinc-600 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-brand-400/40 dark:hover:text-brand-300"
                >
                  {item!.product.name}
                </Link>
              ))}
              <Link href="/search/" className="text-brand-600 hover:underline dark:text-brand-300">
                全部镜像 →
              </Link>
              <Link href="/wizard/" className="text-brand-600 hover:underline dark:text-brand-300">
                分步挑选 →
              </Link>
            </div>
          </div>

          {/* stats strip */}
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-200/90 bg-zinc-200/70 shadow-[0_1px_2px_rgb(16_16_32/0.04)] sm:grid-cols-4 dark:border-white/10 dark:bg-white/10">
            {[
              { value: stats.releases, label: "镜像版本" },
              { value: stats.links, label: "下载链接" },
              { value: stats.verifiedReleases, label: "已收录校验码" },
              { value: formatDate(lastCheckedAt()), label: "最近巡检", small: true },
            ].map((item) => (
              <div key={item.label} className="bg-white px-5 py-5 text-center dark:bg-[#0c0c14]">
                <div
                  className={
                    item.small
                      ? "text-[17px] font-semibold tracking-tight text-zinc-800 dark:text-zinc-100"
                      : "text-[26px] font-semibold tracking-tight text-zinc-900 dark:text-white"
                  }
                >
                  {item.value}
                </div>
                <div className="mt-1 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400 dark:text-zinc-500">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Families ---------------- */}
      <section className="container-page pt-8">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              按系统分类查找
            </h2>
            <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
              三大类目，十个产品，覆盖桌面、服务器与办公场景
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {families.map((f) => (
            <FamilyCard key={f.id} family={f} />
          ))}
        </div>
      </section>

      {/* ---------------- Featured ---------------- */}
      <section className="container-page pt-16">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              热门镜像
            </h2>
            <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
              装机量最高、被问得最多的几个版本
            </p>
          </div>
          <Link
            href="/search/"
            className="group flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-brand-600 dark:text-brand-300"
          >
            浏览全部
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map(({ product, release }) => (
            <ReleaseCard key={product.slug} release={release!} />
          ))}
        </div>
      </section>

      {/* ---------------- Why ---------------- */}
      <section className="container-page pt-20">
        <div className="rounded-3xl border border-zinc-200/80 bg-white/60 p-6 backdrop-blur sm:p-9 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="max-w-xl">
            <Badge variant="brand">为什么是 ISOLib</Badge>
            <h2 className="mt-3 text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">
              只做索引，把选择权留给你
            </h2>
            <p className="mt-2 text-[13.5px] leading-6 text-zinc-500 dark:text-zinc-400">
              不绑定主盘、不强制注册、不弹广告。每个版本给你多个来源，用什么网盘由你自己的会员决定。
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Fingerprint,
                title: "校验码透明",
                desc: "能查到的 SHA-256 全部展示，一键复制，下载后自行比对。",
              },
              {
                icon: Layers,
                title: "多网盘并存",
                desc: "123 / 夸克 / 百度 / 迅雷 / 光鸭，外加官方直链与 eD2k。",
              },
              {
                icon: RefreshCw,
                title: "链接自动巡检",
                desc: "每周探测分享页有效性，失效即标记，不给你点空链接。",
              },
              {
                icon: ServerOff,
                title: "不托管文件",
                desc: "本站不存 ISO 本体，只收录官方信息与公开分享链接。",
              },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-zinc-200/70 bg-white p-5 dark:border-white/10 dark:bg-white/[0.04]"
              >
                <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/12 dark:text-brand-300">
                  <f.icon className="size-4" />
                </span>
                <h3 className="mt-3.5 text-[14.5px] font-semibold text-zinc-900 dark:text-white">
                  {f.title}
                </h3>
                <p className="mt-1.5 text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">
                  {f.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Steps ---------------- */}
      <section className="container-page pt-20">
        <div className="text-center">
          <h2 className="text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-white">
            三步拿到镜像
          </h2>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-zinc-400">
            不用注册，不用看广告
          </p>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              n: "01",
              title: "选系统与版本",
              desc: "按 Windows / Linux / Office 分类进入，挑版本、架构与语言。",
            },
            {
              n: "02",
              title: "挑一个下载源",
              desc: "官方直链最稳，网盘看你已开的会员，eD2k 适合大文件保种。",
            },
            {
              n: "03",
              title: "比对校验码",
              desc: "下载完成后用 SHA-256 比对，一致再制作启动盘，避免被篡改。",
            },
          ].map((s) => (
            <div key={s.n} className="relative rounded-2xl border border-zinc-200/80 bg-white p-6 dark:border-white/10 dark:bg-white/[0.035]">
              <span className="mono text-[13px] font-semibold text-brand-500 dark:text-brand-300">
                {s.n}
              </span>
              <h3 className="mt-3 text-[15px] font-semibold text-zinc-900 dark:text-white">{s.title}</h3>
              <p className="mt-1.5 text-[12.5px] leading-6 text-zinc-500 dark:text-zinc-400">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ---------------- CTA ---------------- */}
      <section className="container-page pt-20">
        <div className="relative overflow-hidden rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-50 via-white to-white p-8 text-center sm:p-12 dark:border-brand-400/20 dark:from-brand-950/40 dark:via-[#0b0b14] dark:to-[#0b0b14]">
          <div className="glow-orb left-1/2 top-0 size-72 -translate-x-1/2 bg-brand-500/25" />
          <h2 className="relative text-[24px] font-semibold tracking-tight text-zinc-900 dark:text-white">
            没找到你要的版本？
          </h2>
          <p className="relative mx-auto mt-2 max-w-lg text-[13.5px] leading-6 text-zinc-500 dark:text-zinc-400">
            看看所有镜像的分布，或者先确认一下当前链接的健康度。缺失的版本会按需求优先级补充。
          </p>
          <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/search/"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-[14px] font-medium text-white shadow-[0_10px_24px_-12px_rgb(90_72_232/0.9)] transition-colors hover:bg-brand-500"
            >
              搜索全部镜像
              <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/wizard/"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-5 text-[14px] font-medium text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-100 dark:border-brand-400/30 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/20"
            >
              分步挑选镜像
            </Link>
            <Link
              href="/status/"
              className="inline-flex h-11 items-center rounded-xl border border-zinc-200 bg-white px-5 text-[14px] font-medium text-zinc-700 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-200"
            >
              查看巡检状态
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
