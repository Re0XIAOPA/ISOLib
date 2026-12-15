"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCcw,
  Terminal,
} from "lucide-react";
import { CopyButton } from "./copy-button";
import { WindowsMark } from "./logo";
import { cn } from "@/lib/utils";

export type FlowLink = {
  id: string;
  providerName: string;
  providerShort: string;
  url: string;
  accessCode: string | null;
  status: "active" | "dead" | "unchecked";
  requiresMembership: boolean;
  note: string;
};

export type FlowRelease = {
  id: string;
  version: string;
  build: string;
  channel: string;
  edition: string;
  arch: string;
  languageName: string;
  filename: string;
  size: string;
  sha256: string | null;
  latest: boolean;
  supportStatus: "supported" | "discontinued";
  eol: string | null;
  official: string;
  href: string;
  links: FlowLink[];
};

export type FlowProduct = {
  slug: string;
  name: string;
  family: string;
  vendor: string;
  tagline: string;
  releases: FlowRelease[];
};

export type FlowFamily = {
  id: string;
  name: string;
  zh: string;
  count: number;
};

const statusLabel: Record<FlowLink["status"], string> = {
  active: "可用",
  dead: "已失效",
  unchecked: "待巡检",
};

const statusDot: Record<FlowLink["status"], string> = {
  active: "bg-emerald-500",
  dead: "bg-rose-500",
  unchecked: "bg-amber-400",
};

function FamilyIcon({ id, className }: { id: string; className?: string }) {
  if (id === "windows") return <WindowsMark className={className} />;
  if (id === "linux") return <Terminal className={className} strokeWidth={1.9} />;
  return <FileText className={className} strokeWidth={1.9} />;
}

function Step({
  index,
  title,
  hint,
  children,
}: {
  index: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-12 first:mt-0">
      <div className="flex justify-center">
        <span className="step-num">{index}</span>
      </div>
      <h2 className="step-title">{title}</h2>
      {hint ? <p className="step-hint">{hint}</p> : null}
      <div className="mx-auto mt-6 max-w-[440px] space-y-2.5">{children}</div>
    </section>
  );
}

export function FlowSteps({
  families,
  products,
}: {
  families: FlowFamily[];
  products: FlowProduct[];
}) {
  const [family, setFamily] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [tab, setTab] = useState<"supported" | "discontinued">("supported");

  const step2Ref = useRef<HTMLDivElement | null>(null);
  const step3Ref = useRef<HTMLDivElement | null>(null);
  const step4Ref = useRef<HTMLDivElement | null>(null);

  const familyProducts = family ? products.filter((p) => p.family === family) : [];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const release = product && rid ? product.releases.find((r) => r.id === rid) : undefined;

  useEffect(() => {
    if (!family) return;
    if (!slug && step2Ref.current) {
      step2Ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [family, slug]);

  useEffect(() => {
    if (slug && step3Ref.current) {
      step3Ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [slug]);

  useEffect(() => {
    if (rid && step4Ref.current) {
      step4Ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [rid]);

  function restart() {
    setFamily(null);
    setSlug(null);
    setRid(null);
    setTab("supported");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const grouped = product
    ? {
        supported: product.releases.filter((r) => r.supportStatus === "supported"),
        discontinued: product.releases.filter((r) => r.supportStatus === "discontinued"),
      }
    : { supported: [], discontinued: [] };

  const activeList = product ? grouped[tab] : [];

  return (
    <div className="container-flow pb-20 pt-14">
      {/* 1 · 系统分类 */}
      <Step index={1} title="系统分类" hint="先选一大类，后面只显示相关的产品">
        {families.map((item) => {
          const selected = family === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-selected={selected}
              onClick={() => {
                setFamily(item.id);
                setSlug(null);
                setRid(null);
              }}
              className="option-pill"
            >
              <span className="option-radio" />
              <FamilyIcon id={item.id} className="size-4 text-amethyst-500" />
              <span className="flex-1 font-medium">{item.name}</span>
              <span className="text-[12px] text-ink-400">{item.count} 个产品</span>
            </button>
          );
        })}
      </Step>

      {/* 2 · 产品 */}
      {family ? (
        <div ref={step2Ref}>
          <Step
            index={2}
            title="要哪个系统"
            hint={`${families.find((f) => f.id === family)?.name} 下共 ${familyProducts.length} 个`}
          >
            {familyProducts.map((item) => {
              const selected = slug === item.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  data-selected={selected}
                  onClick={() => {
                    setSlug(item.slug);
                    setRid(null);
                    setTab("supported");
                  }}
                  className="option-pill"
                >
                  <span className="option-radio" />
                  <span className="flex-1">
                    <span className="block font-medium">{item.name}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-ink-400">
                      {item.tagline}
                    </span>
                  </span>
                  {selected ? (
                    <Check className="size-4 shrink-0 text-amethyst-500" />
                  ) : null}
                </button>
              );
            })}
          </Step>
        </div>
      ) : null}

      {/* 3 · 版本 */}
      {product ? (
        <div ref={step3Ref}>
          <Step index={3} title="版本" hint={`${product.releases.length} 个版本`}>
            <div className="flex justify-center pb-1">
              <div className="segment" role="tablist" aria-label="版本支持状态">
                {(
                  [
                    ["supported", "受支持", grouped.supported.length],
                    ["discontinued", "已停止支持", grouped.discontinued.length],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={tab === key}
                    data-active={tab === key}
                    onClick={() => setTab(key)}
                    className="segment-item"
                  >
                    {label}
                    <span className="segment-count">{count}</span>
                  </button>
                ))}
              </div>
            </div>

            {activeList.length ? (
              activeList.map((item) => {
                const selected = rid === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-selected={selected}
                    onClick={() => setRid(item.id)}
                    className="option-pill items-start"
                  >
                    <span className="option-radio mt-1" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="font-semibold">{item.version}</span>
                        {item.latest ? <span className="badge-latest">最新</span> : null}
                      </span>
                      <span className="mt-1 block text-[11.5px] leading-5 text-ink-400">
                        Build {item.build} · {item.edition} · {item.arch} · {item.languageName}
                        {item.eol ? ` · 支持至 ${item.eol}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11.5px] text-ink-400">{item.size}</span>
                  </button>
                );
              })
            ) : (
              <p className="rounded-xl bg-amethyst-50 px-4 py-4 text-center text-[12.5px] text-ink-400">
                这个分组下暂时没有版本，试试另一边。
              </p>
            )}
          </Step>
        </div>
      ) : null}

      {/* 4 · 下载 */}
      {product && release ? (
        <div ref={step4Ref}>
          <Step index={4} title="下载" hint="先比对校验码，再挑自己已开通的来源">
            <div className="download-card">
              <div className="px-5 pb-4 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[12px] text-ink-400">文件名</p>
                    <p className="mt-1 break-all font-mono text-[12px] leading-5 text-ink-900">
                      {release.filename}
                    </p>
                  </div>
                  <CopyButton value={release.filename} compact label="复制文件名" />
                </div>
              </div>

              <dl>
                <div className="meta-row">
                  <dt>SHA-256</dt>
                  <dd>
                    {release.sha256 ? (
                      <span className="font-mono text-[11px]">{release.sha256}</span>
                    ) : (
                      <span className="text-amber-600">未收录 · 待补充</span>
                    )}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>体积</dt>
                  <dd>{release.size}</dd>
                </div>
                <div className="meta-row">
                  <dt>版本</dt>
                  <dd>
                    {release.version} · {release.build} · {release.channel}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>架构 / 语言</dt>
                  <dd>
                    {release.arch} · {release.languageName}
                  </dd>
                </div>
              </dl>

              {release.sha256 ? (
                <div className="px-5 py-3">
                  <CopyButton value={release.sha256} label="复制 SHA-256" compact />
                </div>
              ) : null}

              <div className="border-t border-[#f0eff8] px-5 py-4">
                <p className="text-[12px] font-semibold text-amethyst-500">
                  下载源 · {release.links.length} 个
                </p>
                <div className="mt-3 space-y-2">
                  {release.links.map((link) => (
                    <div
                      key={link.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border border-amethyst-100 px-3 py-2.5",
                        link.status === "dead" && "opacity-60",
                      )}
                    >
                      <span className={cn("size-1.5 shrink-0 rounded-full", statusDot[link.status])} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="text-[13px] font-medium text-ink-900">
                            {link.providerName}
                          </span>
                          <span className="text-[10.5px] text-ink-400">{statusLabel[link.status]}</span>
                          {link.requiresMembership ? (
                            <span className="rounded bg-amber-50 px-1 py-px text-[10px] text-amber-700">
                              需会员
                            </span>
                          ) : null}
                        </span>
                        {link.accessCode ? (
                          <span className="mt-0.5 block text-[11px] text-ink-400">
                            提取码 {link.accessCode}
                          </span>
                        ) : null}
                      </span>
                      {link.status === "dead" ? (
                        <span className="shrink-0 text-[11.5px] text-ink-400">失效</span>
                      ) : (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary shrink-0 px-3 py-1.5 text-[12px]"
                        >
                          打开
                          <ArrowUpRight className="size-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href={release.official}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amethyst-500 hover:underline"
                  >
                    厂商官方页面
                    <ExternalLink className="size-3.5" />
                  </a>
                  <Link
                    href={release.href}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-amethyst-500 hover:underline"
                  >
                    查看完整详情
                    <ArrowUpRight className="size-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-5 pt-5 text-[12px]">
              <button
                type="button"
                onClick={restart}
                className="inline-flex items-center gap-1.5 text-ink-400 transition-colors hover:text-amethyst-500"
              >
                <RotateCcw className="size-3.5" />
                重新开始
              </button>
              <span className="text-ink-400/60">·</span>
              <button
                type="button"
                onClick={() => {
                  setRid(null);
                  setTab(release.supportStatus);
                }}
                className="inline-flex items-center gap-1.5 text-ink-400 transition-colors hover:text-amethyst-500"
              >
                <RefreshCw className="size-3.5" />
                换个版本
              </button>
            </div>
          </Step>
        </div>
      ) : null}
    </div>
  );
}
