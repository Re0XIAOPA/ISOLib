"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, RotateCcw, Shuffle, Tag } from "lucide-react";
import { CopyButton } from "./copy-button";
import { FamilyIcon } from "./family-icon";
import { ProductMark } from "./product-icon";
import { ProviderBadge } from "./provider-icon";
import { cn, smoothScrollTo } from "@/lib/utils";
import { statusNames, t, versionLabel, type Locale } from "@/lib/i18n";

export type FlowLink = {
  id: string;
  provider: string;
  providerName: string;
  url: string;
  accessCode: string | null;
  status: "active" | "dead" | "unchecked";
  requiresSignin: boolean;
  note: string;
};

export type FlowRelease = {
  id: string;
  version: string;
  build: string;
  channel: string;
  edition: string;
  arch: string;
  language: string;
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
  tagline: string;
  href: string;
  releases: FlowRelease[];
};

export type FlowFamily = { id: string; name: string; zh: string; count: number };

const statusTone: Record<FlowLink["status"], string> = {
  active: "text-emerald-600",
  dead: "text-rose-600",
  unchecked: "text-amber-600",
};


/** 同一版本、同一构建号的多语言 / 多架构镜像归为一组，版本列表里只出现一次 */
type VersionGroup = {
  key: string;
  version: string;
  build: string;
  supportStatus: FlowRelease["supportStatus"];
  eol: string | null;
  latest: boolean;
  releases: FlowRelease[];
};

function groupVersions(list: FlowRelease[]): VersionGroup[] {
  const map = new Map<string, VersionGroup>();
  for (const release of list) {
    const key = `${release.version}::${release.build}`;
    const group = map.get(key);
    if (group) {
      group.releases.push(release);
      group.latest = group.latest || release.latest;
      continue;
    }
    map.set(key, {
      key,
      version: release.version,
      build: release.build,
      supportStatus: release.supportStatus,
      eol: release.eol,
      latest: release.latest,
      releases: [release],
    });
  }
  return Array.from(map.values());
}

/** 步骤的三种状态：可交互、下一步预览（只露出第一张卡片的一点边缘）、未到达（不渲染） */
type StageState = "active" | "peek" | "hidden";

function Stage({
  index,
  title,
  hint,
  state,
  innerRef,
  wide,
  children,
}: {
  index: number;
  title: string;
  hint?: string;
  state: StageState;
  innerRef?: React.Ref<HTMLElement>;
  wide?: boolean;
  children: React.ReactNode;
}) {
  if (state === "hidden") return null;
  const peek = state === "peek";

  return (
    <section
      ref={innerRef}
      data-stage-state={state}
      aria-label={title}
      aria-hidden={peek || undefined}
      inert={peek || undefined}
      className="stage mt-16 scroll-mt-28 md:mt-20"
    >
      <div className="flex justify-center">
        <span className="step-num">{index}</span>
      </div>
      <h2 className="step-title">{title}</h2>
      {hint ? <p className="step-hint">{hint}</p> : null}
      <div className="stage-reveal mt-7">
        <div
          className={cn(
            "stage-body mx-auto w-full space-y-3",
            wide ? "max-w-[512px] md:max-w-[672px]" : "max-w-[512px] md:max-w-[576px]",
          )}
        >
          {children}
        </div>
      </div>
    </section>
  );
}

/** 预览态下还不能确定具体选项时，用占位卡片露出“后面还有内容”的暗示 */
function PlaceholderRows({ count = 2 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="option-pill cursor-default">
          <span className="option-radio" />
          <span className="h-[0.9rem] w-28 rounded-full bg-[#e6edf7] md:w-36" />
        </div>
      ))}
    </>
  );
}

export function FlowSteps({
  locale,
  families,
  products,
}: {
  locale: Locale;
  families: FlowFamily[];
  products: FlowProduct[];
}) {
  const dict = t(locale);
  const [family, setFamily] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [vkey, setVkey] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [tab, setTab] = useState<"supported" | "discontinued">("supported");
  const [recommendedId, setRecommendedId] = useState<string | null>(null);

  const step2Ref = useRef<HTMLElement | null>(null);
  const step3Ref = useRef<HTMLElement | null>(null);
  const step4Ref = useRef<HTMLElement | null>(null);
  const step5Ref = useRef<HTMLElement | null>(null);

  const familyProducts = family ? products.filter((p) => p.family === family) : [];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const release = product && rid ? product.releases.find((r) => r.id === rid) : undefined;
  const allGroups = product ? groupVersions(product.releases) : [];
  const selectedGroup = vkey ? allGroups.find((g) => g.key === vkey) : undefined;
  const needsVariantStep = Boolean(selectedGroup && selectedGroup.releases.length > 1);
  const downloadStep = needsVariantStep ? 5 : 4;
  // 版本列表里只要有一个版本带多语言/多架构镜像，选完产品后下一步大概率是“语言与架构”
  const likelyVariant = allGroups.some((g) => g.releases.length > 1);

  // 每一步的状态：当前可交互 → 下一步只露一点 → 再往后不渲染
  const step2State: StageState = family ? "active" : "peek";
  const step3State: StageState = product ? "active" : family ? "peek" : "hidden";
  const step4State: StageState =
    needsVariantStep && vkey ? "active" : product && !vkey && likelyVariant ? "peek" : "hidden";
  const step5State: StageState = release
    ? "active"
    : (needsVariantStep && vkey && !rid) || (product && !vkey && !likelyVariant)
      ? "peek"
      : "hidden";

  // 展开发生在目标步骤自己的位置，标题不会移动，所以按顶部对齐滚动是稳定的
  useEffect(() => {
    if (family && !slug) smoothScrollTo(step2Ref.current, "start");
  }, [family, slug]);

  useEffect(() => {
    if (slug) smoothScrollTo(step3Ref.current, "start");
  }, [slug]);

  useEffect(() => {
    if (vkey && needsVariantStep) smoothScrollTo(step4Ref.current, "start");
  }, [vkey, needsVariantStep]);

  useEffect(() => {
    if (rid) smoothScrollTo(step5Ref.current, "start");
  }, [rid]);

  // 浏览器语言只用来标“推荐”，不替用户做选择，这样第 4、5 步是先后出现的
  useEffect(() => {
    if (!selectedGroup) {
      setRecommendedId(null);
      return;
    }
    const browser = (typeof navigator !== "undefined" ? navigator.language : "zh-cn").toLowerCase();
    const wanted = browser.startsWith("zh") ? "zh-cn" : browser.startsWith("en") ? "en-us" : browser;
    const matched =
      selectedGroup.releases.find((item) => item.language.toLowerCase() === wanted) ??
      selectedGroup.releases.find((item) => item.language.toLowerCase().startsWith(wanted.slice(0, 2)));
    setRecommendedId(matched?.id ?? selectedGroup.releases[0].id);
  }, [selectedGroup]);


  useEffect(() => {
    const onPick = (event: Event) => {
      const slug = (event as CustomEvent<{ slug?: string }>).detail?.slug;
      const picked = products.find((item) => item.slug === slug);
      if (!picked) return;
      setFamily(picked.family);
      setSlug(picked.slug);
      setVkey(null);
      setRid(null);
      setTab("supported");
    };
    window.addEventListener("isolib:pick", onPick);
    return () => window.removeEventListener("isolib:pick", onPick);
  }, [products]);

  const grouped = {
    supported: allGroups.filter((g) => g.supportStatus === "supported"),
    discontinued: allGroups.filter((g) => g.supportStatus === "discontinued"),
  };
  const activeGroups = product ? grouped[tab] : [];

  function restart() {
    setFamily(null);
    setSlug(null);
    setVkey(null);
    setRid(null);
    setTab("supported");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseVersion(group: VersionGroup) {
    setVkey(group.key);
    setTab(group.supportStatus);
    // 多镜像版本：只标出推荐项，仍由用户点一下进入下一步，保持“逐步展开”的节奏
    setRid(group.releases.length === 1 ? group.releases[0].id : null);
  }

  return (
    <div className="container-flow pb-16 pt-10 md:pt-12">
      {/* 1 · 大类 */}
      <Stage index={1} title={dict.flow.step1} hint={dict.flow.hint1} state="active">
        {families.map((item) => (
          <button
            key={item.id}
            type="button"
            data-selected={family === item.id}
            onClick={() => {
              setFamily(item.id);
              setSlug(null);
              setVkey(null);
              setRid(null);
            }}
            className="option-pill"
          >
            <span className="option-radio" />
            <FamilyIcon family={item.id} className="size-10" />
            <span className="flex-1 font-bold">{item.name}</span>
          </button>
        ))}
      </Stage>

      {/* 2 · 操作系统：还没选大类时只露出第一张卡片的上沿 */}
      <Stage
        index={2}
        title={dict.flow.step2}
        hint={family ? dict.flow.hint2(familyProducts.length) : dict.flow.ghost2}
        state={step2State}
        innerRef={step2Ref}
      >
        {family ? (
          familyProducts.map((item) => (
            <button
              key={item.slug}
              type="button"
              data-selected={slug === item.slug}
              onClick={() => {
                setSlug(item.slug);
                setVkey(null);
                setRid(null);
                setTab("supported");
              }}
              className="option-pill"
            >
              <span className="option-radio" />
              <ProductMark slug={item.slug} family={item.family} className="size-10" />
              <span className="flex-1 font-bold">{item.name}</span>
            </button>
          ))
        ) : (
          <PlaceholderRows count={2} />
        )}
      </Stage>

      {/* 3 · 版本：同一版本只出现一次 */}
      <Stage
        index={3}
        title={dict.flow.step3}
        hint={product ? dict.flow.hint3(allGroups.length) : undefined}
        state={step3State}
        innerRef={step3Ref}
      >
        {product ? (
          <>
            <div className="flex justify-center pb-2">
              <div className="segment" role="tablist" aria-label={dict.flow.step3}>
                {(
                  [
                    ["supported", dict.flow.supported, grouped.supported.length],
                    ["discontinued", dict.flow.discontinued, grouped.discontinued.length],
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

            {activeGroups.length ? (
              activeGroups.map((group) => (
                <button
                  key={group.key}
                  type="button"
                  data-selected={vkey === group.key}
                  onClick={() => chooseVersion(group)}
                  className="option-pill items-start"
                >
                  <span className="option-radio mt-1.5" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <Tag className="size-4 text-amethyst-500" strokeWidth={2} aria-hidden="true" />
                      <span className="font-bold">{versionLabel(locale, group.version)}</span>
                      {group.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
                    </span>
                    <span className="mt-1.5 block text-[1rem] leading-6 text-ink-600">
                      {[group.build, dict.flow.variantCount(group.releases.length), group.eol ? `${dict.release.eol} ${group.eol}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <p className="option-pill cursor-default justify-center text-ink-400">{dict.flow.emptyGroup}</p>
            )}
          </>
        ) : (
          <PlaceholderRows count={3} />
        )}
      </Stage>

      {/* 4 · 语言与架构：同一版本存在多个镜像时才出现 */}
      <Stage
        index={4}
        title={dict.flow.stepVariant}
        hint={selectedGroup ? dict.flow.hintVariant(selectedGroup.releases.length) : undefined}
        state={step4State}
        innerRef={step4Ref}
      >
        {selectedGroup ? (
          <>
            {selectedGroup.releases.map((item) => (
              <button
                key={item.id}
                type="button"
                data-selected={rid === item.id}
                onClick={() => setRid(item.id)}
                className="option-pill items-start"
              >
                <span className="option-radio mt-1.5" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold">{item.languageName}</span>
                    <span className="text-[0.8125rem] font-medium uppercase tracking-wide text-ink-400">
                      {item.language}
                    </span>
                    {recommendedId === item.id && rid !== item.id ? (
                      <span className="rounded bg-amethyst-50 px-2 py-px text-[0.75rem] font-semibold text-amethyst-600">
                        {dict.flow.recommended}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-2 block text-[0.875rem] leading-6">
                    <span className="text-ink-400">{dict.release.arch}</span>{" "}
                    <span className="font-medium text-ink-900">{item.arch}</span>
                  </span>
                  <span className="block text-[0.875rem] leading-6">
                    <span className="text-ink-400">{dict.release.edition}</span>{" "}
                    <span className="font-medium text-ink-900">{item.edition}</span>
                  </span>
                  <span className="mt-1 block break-all font-mono text-[0.9375rem] leading-6 text-ink-600">
                    {item.filename}
                  </span>
                </span>
              </button>
            ))}
            <p className="pt-1 text-center text-[0.8125rem] text-ink-400">{dict.flow.autoLang}</p>
          </>
        ) : (
          <PlaceholderRows count={2} />
        )}
      </Stage>

      {/* 4/5 · 下载 */}
      <Stage index={downloadStep} title={dict.flow.step4} hint={dict.flow.hint4} state={step5State} innerRef={step5Ref} wide>
        {release ? (
          <>
            <div className="download-card">
              <div className="px-5 pb-4 pt-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[1rem] font-medium text-ink-400">{dict.release.filename}</p>
                    <p className="mt-1.5 break-all font-mono text-[1.0625rem] leading-6 text-ink-900">
                      {release.filename}
                    </p>
                  </div>
                  <CopyButton value={release.filename} compact label={dict.release.copyName} />
                </div>
              </div>

              <dl>
                <div className="meta-row">
                  <dt>{dict.release.sha}</dt>
                  <dd>
                    {release.sha256 ? (
                      <span className="font-mono text-[0.9375rem]">{release.sha256}</span>
                    ) : (
                      <span className="text-amber-600">{dict.release.shaMissing}</span>
                    )}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.size}</dt>
                  <dd>{release.size}</dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.version}</dt>
                  <dd>
                    {release.version} · {release.build} · {release.channel}
                  </dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.language}</dt>
                  <dd>{release.languageName}</dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.arch}</dt>
                  <dd>{release.arch}</dd>
                </div>
                <div className="meta-row">
                  <dt>{dict.release.edition}</dt>
                  <dd>{release.edition}</dd>
                </div>
              </dl>

              <div className="border-t border-[#eff5fb] px-5 py-4">
                <p className="text-[1.0625rem] font-bold text-amethyst-600">
                  {dict.flow.downloadLink} · {release.links.length}
                </p>
                <div className="mt-3 space-y-2">
                  {release.links.map((link) => (
                    <div
                      key={link.id}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border border-[#dcebf9] px-3.5 py-3",
                        link.status === "dead" && "opacity-60",
                      )}
                    >
                      <ProviderBadge provider={link.provider} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[1.0625rem] font-semibold text-ink-900">{link.providerName}</span>
                          {link.requiresSignin ? (
                            <span className="rounded bg-amber-50 px-2 py-px text-[0.8125rem] font-semibold text-amber-700">
                              {dict.flow.signin}
                            </span>
                          ) : null}
                          <span className={cn("text-[0.8125rem]", statusTone[link.status])}>
                            {statusNames[locale][link.status]}
                          </span>
                        </span>
                        {link.accessCode ? (
                          <span className="mt-0.5 block text-[0.875rem] text-ink-400">
                            {dict.flow.accessCode(link.accessCode)}
                          </span>
                        ) : null}
                      </span>
                      {link.status === "dead" ? (
                        <span className="shrink-0 text-[0.875rem] font-medium text-ink-400">{dict.flow.dead}</span>
                      ) : (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary shrink-0"
                        >
                          {dict.flow.open}
                          <ArrowUpRight className="size-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>

                <details className="status-note mt-4">
                  <summary>{dict.release.statusNoteTitle}</summary>
                  <p>{dict.release.statusNote}</p>
                </details>
              </div>
            </div>
          </>
        ) : (
          <PlaceholderRows count={2} />
        )}
      </Stage>

      {family ? (
        <div className="mt-12 flex flex-wrap justify-center gap-3">
          {vkey ? (
            <button
              type="button"
              onClick={() => {
                setRid(null);
                setVkey(null);
                smoothScrollTo(step3Ref.current, "start");
              }}
              className="btn-outline"
            >
              <Shuffle className="size-4" />
              {dict.flow.changeVersion}
            </button>
          ) : null}
          <button type="button" onClick={restart} className="btn-outline">
            <RotateCcw className="size-4" />
            {dict.flow.restart}
          </button>
        </div>
      ) : null}
    </div>
  );
}
