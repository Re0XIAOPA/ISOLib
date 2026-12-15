"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  FileText,
  ShieldCheck,
  Terminal,
  TriangleAlert,
} from "lucide-react";
import { CopyButton } from "./copy-button";
import { WindowsMark } from "./logo";
import { cn } from "@/lib/utils";

export type WizardRelease = {
  id: string;
  version: string;
  build: string;
  arch: string;
  language_name: string;
  edition: string;
  filename: string;
  size: string;
  sha256: string | null;
  latest: boolean;
  totalLinks: number;
  activeLinks: number;
  href: string;
  official: string;
};

export type WizardProduct = {
  slug: string;
  name: string;
  tagline: string;
  family: string;
  accent: string;
  mark: string;
  releases: WizardRelease[];
};

export type WizardFamily = {
  id: string;
  name: string;
  zh: string;
  gradient: string;
  products: number;
  releases: number;
};

const STEP_LABELS = ["选系统", "选产品", "选版本", "拿下载"];

export function WizardFlow({
  families,
  products,
}: {
  families: WizardFamily[];
  products: WizardProduct[];
}) {
  const [family, setFamily] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);

  const familyProducts = family ? products.filter((p) => p.family === family) : [];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const release = product && rid ? product.releases.find((r) => r.id === rid) : undefined;
  const familyMeta = family ? families.find((f) => f.id === family) : undefined;
  const step = release ? 3 : product ? 2 : family ? 1 : 0;

  function goStep(target: number) {
    if (target >= step) return;
    if (target <= 0) {
      setFamily(null);
      setSlug(null);
      setRid(null);
    } else if (target === 1) {
      setSlug(null);
      setRid(null);
    } else if (target === 2) {
      setRid(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
      {/* ---------------- 主面板 ---------------- */}
      <div className="card p-5 sm:p-7">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-2">
          {STEP_LABELS.map((label, index) => {
            const done = index < step;
            const current = index === step;
            return (
              <li key={label} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goStep(index)}
                  disabled={!done}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
                    current &&
                      "border-brand-200 bg-brand-50 text-brand-700 dark:border-brand-400/30 dark:bg-brand-500/15 dark:text-brand-200",
                    done &&
                      "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 dark:border-emerald-400/25 dark:bg-emerald-500/10 dark:text-emerald-300",
                    !done && !current && "border-zinc-200 text-zinc-400 dark:border-white/10 dark:text-zinc-500",
                    done && "cursor-pointer",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-full text-[10.5px] font-semibold",
                      current && "bg-brand-600 text-white",
                      done && "bg-emerald-500 text-white",
                      !done && !current && "bg-zinc-200 text-zinc-500 dark:bg-white/10 dark:text-zinc-400",
                    )}
                  >
                    {done ? <Check className="size-2.5" /> : index + 1}
                  </span>
                  {label}
                </button>
                {index < STEP_LABELS.length - 1 ? (
                  <span className="h-px w-4 bg-zinc-200 dark:bg-white/10" />
                ) : null}
              </li>
            );
          })}
        </ol>

        <div className="mt-6">
          {/* 步骤 1：系统 */}
          {step === 0 ? (
            <div>
              <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">先选系统大类</h2>
              <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                三类目覆盖桌面、服务器与办公场景，选完会收窄到对应产品。
              </p>
              <div className="mt-4 grid gap-3">
                {families.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFamily(item.id);
                      setSlug(null);
                      setRid(null);
                    }}
                    className="group flex w-full items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 text-left transition-all hover:border-brand-300 hover:bg-brand-50/40 hover:shadow-soft dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/40 dark:hover:bg-brand-500/[0.08]"
                  >
                    <span
                      className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow-soft",
                        item.gradient,
                      )}
                    >
                      {item.id === "windows" ? (
                        <WindowsMark className="size-5" />
                      ) : item.id === "linux" ? (
                        <Terminal className="size-5" strokeWidth={1.9} />
                      ) : (
                        <FileText className="size-5" strokeWidth={1.9} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="text-[14.5px] font-semibold text-zinc-900 dark:text-white">
                          {item.name}
                        </span>
                        <span className="text-[12px] text-zinc-400">{item.zh}</span>
                      </span>
                      <span className="mt-0.5 block text-[12px] text-zinc-500 dark:text-zinc-400">
                        {item.products} 个产品 · {item.releases} 个版本
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-zinc-600" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 步骤 2：产品 */}
          {step === 1 ? (
            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                    {familyMeta?.name} 下的产品
                  </h2>
                  <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    还在 {familyMeta?.zh} 这一层，选具体产品。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goStep(0)}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] text-zinc-500 transition-colors hover:text-brand-600 dark:text-zinc-400"
                >
                  <ArrowLeft className="size-3.5" />
                  换系统
                </button>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {familyProducts.map((item) => (
                  <button
                    key={item.slug}
                    type="button"
                    onClick={() => {
                      setSlug(item.slug);
                      setRid(null);
                    }}
                    className="group flex w-full items-start gap-3 rounded-2xl border border-zinc-200 bg-white p-4 text-left transition-all hover:border-brand-300 hover:shadow-soft dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/40"
                  >
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                      style={{ backgroundColor: item.accent }}
                    >
                      {item.mark}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-1.5">
                        <span className="text-[13.5px] font-semibold text-zinc-900 dark:text-white">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-zinc-400">{item.releases.length} 个版本</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-5 text-zinc-500 dark:text-zinc-400">
                        {item.tagline}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 步骤 3：版本 */}
          {step === 2 && product ? (
            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                    {product.name} 的版本
                  </h2>
                  <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    按架构、语言与用途挑一个，标“最新”的通常优先考虑。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goStep(1)}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] text-zinc-500 transition-colors hover:text-brand-600 dark:text-zinc-400"
                >
                  <ArrowLeft className="size-3.5" />
                  换产品
                </button>
              </div>
              <div className="mt-4 grid gap-2.5">
                {product.releases.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRid(item.id)}
                    className="group flex w-full items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 text-left transition-all hover:border-brand-300 hover:bg-brand-50/30 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-brand-400/40 dark:hover:bg-brand-500/[0.06]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13.5px] font-semibold text-zinc-900 dark:text-white">
                          {item.version}
                        </span>
                        {item.latest ? (
                          <span className="rounded-full bg-brand-50 px-1.5 py-px text-[10px] font-medium text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                            最新
                          </span>
                        ) : null}
                        <span className="rounded-full border border-zinc-200 px-1.5 py-px text-[10px] text-zinc-500 dark:border-white/15 dark:text-zinc-400">
                          {item.arch}
                        </span>
                        <span className="text-[10.5px] text-zinc-400">{item.language_name}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
                        Build {item.build} · {item.edition} · {item.activeLinks}/{item.totalLinks} 个来源可用
                      </span>
                    </span>
                    <span className="shrink-0 text-[11.5px] text-zinc-400">≈ {item.size}</span>
                    <ArrowRight className="size-4 shrink-0 text-zinc-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-500 dark:text-zinc-600" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {/* 步骤 4：结果 */}
          {step === 3 && product && release ? (
            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-zinc-900 dark:text-white">拿到了</h2>
                  <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-zinc-400">
                    这个版本的官方信息与多源下载入口已汇总在下方。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => goStep(2)}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] text-zinc-500 transition-colors hover:text-brand-600 dark:text-zinc-400"
                >
                  <ArrowLeft className="size-3.5" />
                  换版本
                </button>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <span
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold text-white shadow-soft"
                  style={{ backgroundColor: product.accent }}
                >
                  {product.mark}
                </span>
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold text-zinc-900 dark:text-white">
                    {product.name} {release.version}
                  </p>
                  <p className="mt-0.5 text-[12px] text-zinc-500 dark:text-zinc-400">
                    {release.arch} · {release.language_name} · {release.edition} · Build {release.build}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-zinc-400">
                    原始文件名
                  </p>
                  <CopyButton compact value={release.filename} label="复制文件名" />
                </div>
                <p className="mt-1.5 break-all font-mono text-[11.5px] leading-5 text-zinc-700 dark:text-zinc-300">
                  {release.filename}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-zinc-200 px-2 py-1 text-[11.5px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                    ≈ {release.size}
                  </span>
                  <span className="rounded-lg border border-zinc-200 px-2 py-1 text-[11.5px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                    {release.activeLinks} 个来源可用
                  </span>
                  {release.sha256 ? (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-50 px-2 py-1 text-[11.5px] text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                      <ShieldCheck className="size-3.5" />
                      SHA-256 已收录
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-50 px-2 py-1 text-[11.5px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                      <TriangleAlert className="size-3.5" />
                      校验码待补充
                    </span>
                  )}
                  {release.sha256 ? <CopyButton compact value={release.sha256} label="复制 SHA-256" /> : null}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Link
                  href={release.href}
                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-[13px] font-medium text-white shadow-lift transition-colors hover:bg-brand-700"
                >
                  查看全部下载方式
                  <ArrowRight className="size-4" />
                </Link>
                <a
                  href={release.official}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 px-4 py-2.5 text-[13px] text-zinc-600 transition-colors hover:border-brand-300 hover:text-brand-600 dark:border-white/10 dark:text-zinc-300 dark:hover:border-brand-400/40"
                >
                  官方页面
                  <ExternalLink className="size-3.5" />
                </a>
                <Link
                  href={`/product/${product.slug}/`}
                  className="inline-flex items-center gap-1.5 px-1 text-[12.5px] text-zinc-500 transition-colors hover:text-brand-600 dark:text-zinc-400"
                >
                  看这个产品的全部版本
                </Link>
              </div>
              <p className="mt-3 text-[11.5px] leading-5 text-zinc-400">
                本站只做索引，不托管镜像文件；网盘下载可能需要对应会员，官方直链与 BT 种子通常免登录。
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* ---------------- 侧栏汇总 ---------------- */}
      <aside className="lg:sticky lg:top-24 lg:h-fit">
        <div className="card p-5">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-400">
            你的选择
          </h2>
          <dl className="mt-3 divide-y divide-zinc-100 dark:divide-white/[0.07]">
            {[
              { label: "系统", value: familyMeta?.name },
              { label: "产品", value: product?.name },
              { label: "版本", value: release?.version },
            ].map((row) => (
              <div key={row.label} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-[11.5px] text-zinc-400">{row.label}</dt>
                <dd
                  className={cn(
                    "text-right text-[12.5px]",
                    row.value ? "font-medium text-zinc-800 dark:text-zinc-100" : "text-zinc-300 dark:text-zinc-600",
                  )}
                >
                  {row.value ?? "未选"}
                </dd>
              </div>
            ))}
          </dl>

          {release ? (
            <div className="mt-4">
              <div className="rounded-xl bg-emerald-50 px-3 py-2 text-[11.5px] leading-5 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                已锁定 {release.activeLinks} 个可用来源，进入详情页可逐条打开。
              </div>
              <Link
                href={release.href}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-[12.5px] font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
              >
                打开下载页
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-zinc-50 px-3 py-2 text-[11.5px] leading-5 text-zinc-500 dark:bg-white/[0.04] dark:text-zinc-400">
              按上面四步选完，这里会汇总文件名、体积与校验状态。
            </p>
          )}

          <p className="mt-4 text-[11px] leading-5 text-zinc-400">
            不确定要哪个？也可以直接{" "}
            <Link href="/search/" className="text-brand-600 hover:underline dark:text-brand-300">
              搜索全部镜像
            </Link>
            。
          </p>
        </div>
      </aside>
    </div>
  );
}
