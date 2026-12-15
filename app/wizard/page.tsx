import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import {
  families,
  products,
  getProductReleases,
  getReleaseLinks,
  formatBytes,
  getStats,
} from "@/lib/data";
import { WizardFlow, type WizardFamily, type WizardProduct } from "@/components/wizard-flow";
import { absoluteUrl } from "@/lib/utils";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "分步挑选镜像",
  description:
    "按系统 → 产品 → 版本 → 下载四步挑镜像，自动汇总文件名、体积、SHA-256 校验状态与可用来源数量，再进入详情页获取多网盘下载入口。",
  alternates: { canonical: "/wizard/" },
  openGraph: {
    title: `分步挑选镜像 · ${SITE.name}`,
    description: "四步锁定你要的系统镜像，先看校验码状态，再选下载源。",
    url: absoluteUrl("/wizard/"),
  },
};

const wizardFamilies: WizardFamily[] = families.map((family) => {
  const list = products.filter((p) => p.family === family.id);
  return {
    id: family.id,
    name: family.name,
    zh: family.zh,
    gradient: family.gradient,
    products: list.length,
    releases: list.reduce((n, p) => n + getProductReleases(p.slug).length, 0),
  };
});

const wizardProducts: WizardProduct[] = products.map((product) => ({
  slug: product.slug,
  name: product.name,
  tagline: product.tagline,
  family: product.family,
  accent: product.accent,
  mark: product.mark,
  releases: getProductReleases(product.slug).map((release) => {
    const releaseLinks = getReleaseLinks(release.id);
    return {
      id: release.id,
      version: release.version,
      build: release.build,
      arch: release.arch,
      language_name: release.language_name,
      edition: release.edition,
      filename: release.filename,
      size: formatBytes(release.size_bytes),
      sha256: release.sha256,
      latest: Boolean(release.latest),
      totalLinks: releaseLinks.length,
      activeLinks: releaseLinks.filter((link) => link.status === "active").length,
      href: `/release/${release.id}/`,
      official: release.official_url,
    };
  }),
}));

export default function WizardPage() {
  const stats = getStats();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "在 ISOLib 分步挑选系统镜像",
    description:
      "先选系统大类，再选产品与版本，最后比对校验码并挑选下载来源。全程无需注册，网站只做索引，不托管镜像文件。",
    totalTime: "PT2M",
    url: absoluteUrl("/wizard/"),
    step: [
      {
        "@type": "HowToStep",
        position: 1,
        name: "选系统",
        text: "在 Windows、Linux、Office 三个大类中选一个。",
        url: absoluteUrl("/wizard/"),
      },
      {
        "@type": "HowToStep",
        position: 2,
        name: "选产品与版本",
        text: "选择具体产品，再按架构、语言与用途挑一个版本。",
        url: absoluteUrl("/wizard/"),
      },
      {
        "@type": "HowToStep",
        position: 3,
        name: "比对校验码并下载",
        text: "复制官方 SHA-256 校验码，下载完成后比对，再选择自己已开通的网盘或官方直链。",
        url: absoluteUrl("/wizard/"),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="container-page pt-8">
        <nav
          className="flex items-center gap-1.5 text-[12px] text-zinc-400 dark:text-zinc-500"
          aria-label="面包屑"
        >
          <Link href="/" className="transition-colors hover:text-brand-600 dark:hover:text-brand-300">
            首页
          </Link>
          <ChevronRight className="size-3" />
          <span className="text-zinc-600 dark:text-zinc-300">分步挑选</span>
        </nav>
      </div>

      <section className="container-page pt-6">
        <div className="max-w-2xl">
          <h1 className="text-[27px] font-semibold tracking-tight text-zinc-900 sm:text-[30px] dark:text-white">
            分步挑选镜像
          </h1>
          <p className="mt-2 text-[13.5px] leading-6 text-zinc-500 dark:text-zinc-400">
            像向导一样四步走：<span className="text-zinc-700 dark:text-zinc-200">选系统 → 选产品 → 选版本 → 拿下载</span>。
            每步只显示当前相关的选项，选完自动汇总文件名、体积与校验状态。
          </p>
          <p className="mt-3 text-[12px] text-zinc-400 dark:text-zinc-500">
            覆盖 {stats.products} 个产品 · {stats.releases} 个版本 · {stats.links} 条下载链接
          </p>
        </div>
      </section>

      <section className="container-page mt-7">
        <WizardFlow families={wizardFamilies} products={wizardProducts} />
      </section>

      <section className="container-page mt-10">
        <div className="rounded-2xl border border-zinc-200/80 bg-white/70 p-5 text-[12.5px] leading-6 text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
          <p className="font-medium text-zinc-700 dark:text-zinc-200">选完之后</p>
          <p className="mt-1.5">
            详情页会把下载源按「免会员 / 需会员」分成两组，每条都标注最近一次巡检状态，你可以直接用自己已开通的网盘；
            官方直链与官方 BT 种子通常免登录，但国内速度不稳定，适合长期保种。
          </p>
          <p className="mt-2">
            本站不存储、不上传任何镜像文件。校验码只展示厂商公布的原值，未收录的版本会明确标注「待补充」，不做猜测。
          </p>
        </div>
      </section>
    </>
  );
}
