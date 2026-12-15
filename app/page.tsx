import Link from "next/link";
import { Sparkles } from "lucide-react";
import {
  formatBytes,
  formatDate,
  getProductReleases,
  getReleaseLinks,
  getStats,
  products,
} from "@/lib/data";
import { PageHero } from "@/components/page-hero";
import { FlowSteps, type FlowFamily, type FlowProduct } from "@/components/flow-steps";
import { absoluteUrl } from "@/lib/utils";
import { families } from "@/lib/data";
import { productHref } from "@/lib/data";

export const metadata = {
  title: "系统镜像索引，几步拿到能下的链接",
  description:
    "ISOLib 收录 Windows、Linux 与 Office 的官方镜像信息与多网盘分享链接：选系统、选版本、比对 SHA-256，再挑自己已开通的来源。只做索引，不托管镜像文件。",
  alternates: { canonical: "/" },
};

export default function HomePage() {
  const stats = getStats();
  const quickPicks = ["windows-11", "windows-10", "ubuntu", "debian", "rocky-linux", "office-2021"]
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p): p is (typeof products)[number] => Boolean(p));

  const flowFamilies: FlowFamily[] = families.map((family) => ({
    id: family.id,
    name: family.name,
    zh: family.zh,
    count: products.filter((p) => p.family === family.id).length,
  }));

  const flowProducts: FlowProduct[] = products.map((product) => ({
    slug: product.slug,
    name: product.name,
    family: product.family,
    vendor: product.vendor,
    tagline: product.tagline,
    releases: getProductReleases(product.slug).map((release) => ({
      id: release.id,
      version: release.version,
      build: release.build,
      channel: release.channel,
      edition: release.edition,
      arch: release.arch,
      languageName: release.language_name,
      filename: release.filename,
      size: `≈ ${formatBytes(release.size_bytes)}`,
      sha256: release.sha256,
      latest: Boolean(release.latest),
      supportStatus: release.support_status,
      eol: release.eol ? formatDate(release.eol) : null,
      official: release.official_url,
      href: `/release/${release.id}/`,
      links: getReleaseLinks(release.id).map((link) => {
        const provider = {
          official: "官方直链",
          "123": "123 网盘",
          quark: "夸克网盘",
          baidu: "百度网盘",
          xunlei: "迅雷云盘",
          guangya: "光鸭云盘",
          ed2k: "eD2k 链接",
          torrent: "BT 种子",
        }[link.provider] ?? link.provider;
        return {
          id: link.id,
          providerName: provider,
          providerShort: link.provider,
          url: link.url,
          accessCode: link.access_code,
          status: link.status,
          requiresMembership: link.requires_membership,
          note: link.note ?? "",
        };
      }),
    })),
  }));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "如何在 ISOLib 找到并下载需要的系统镜像",
    totalTime: "PT2M",
    step: [
      { "@type": "HowToStep", position: 1, name: "选择系统分类", text: "先选 Windows、Linux 或 Office。" },
      { "@type": "HowToStep", position: 2, name: "选择具体系统", text: "在分类里选要装的产品，例如 Windows 11。" },
      {
        "@type": "HowToStep",
        position: 3,
        name: "选择版本",
        text: "按受支持状态、语言与版本号挑选，最新版会标注 Latest。",
      },
      {
        "@type": "HowToStep",
        position: 4,
        name: "挑选下载来源",
        text: "按自己已有的网盘会员选择来源，并用页面上的 SHA-256 校验文件。",
      },
    ],
    url: absoluteUrl("/"),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PageHero
        size="lg"
        lines={[
          { text: "需要的系统镜像" },
          { text: "在这里都有", dim: true },
          { text: "选几步" },
          { text: "就能拿到下载链接" },
        ]}
        subtitle={
          <>
            要重装系统？想换一个发行版？
            <br />
            从官方 ISO 到校验码和网盘备份，一次看全。
          </>
        }
        action={
          <a href="#start" className="btn-white">
            开始挑选
            <Sparkles className="size-4" />
          </a>
        }
        meta={
          <>
            <p className="text-[13.5px] text-white/85">
              已收录 <span className="font-semibold text-white">{stats.releases}</span> 个版本 ·
              <span className="font-semibold text-white"> {stats.links}</span> 条下载链接
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {quickPicks.map((item) => (
                <Link
                  key={item.slug}
                  href={productHref(item.slug)}
                  className="rounded-full bg-white/15 px-3.5 py-1.5 text-[12.5px] text-white/90 transition-colors hover:bg-white/25"
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </>
        }
      />

      <div id="start">
        <FlowSteps families={flowFamilies} products={flowProducts} />
      </div>
    </>
  );
}
