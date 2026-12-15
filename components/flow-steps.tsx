"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Download, RotateCcw, Shuffle, Tag } from "lucide-react";
import { CopyButton } from "./copy-button";
import { FamilyIcon } from "./family-icon";
import { ProductMark } from "./product-icon";
import { ProviderBadge } from "./provider-icon";
import { cn, smoothScrollTo, urlHost } from "@/lib/utils";
import { statusNames, t, versionLabel, type Locale } from "@/lib/i18n";

export type FlowLink = {
  id: string;
  provider: string;
  providerName: string;
  /** 网盘 / 镜像站 / 官方直链，决定按钮下方写 “服务” 还是 “Server” */
  kind: "pansite" | "mirror" | "official";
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
  releaseDate: string;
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

/**
 * 每种系统要走的步骤不一样：
 * Windows 有构建号与版本类型，Office 只有版本类型与语言，Linux 用镜像类型（Netinst / DVD / Live）代替构建。
 * 每一步只有在“这一批镜像里真的存在多个取值”时才会出现，所以同一套代码能适配所有系统。
 */
type AttrKey = "build" | "edition" | "language" | "arch";
type Picks = Partial<Record<AttrKey, string>>;

const FAMILY_ATTRS: Record<string, AttrKey[]> = {
  windows: ["build", "edition", "language", "arch"],
  linux: ["edition", "arch"],
  office: ["edition", "language", "arch"],
};

type VersionGroup = {
  key: string;
  version: string;
  build: string;
  supportStatus: FlowRelease["supportStatus"];
  eol: string | null;
  latest: boolean;
  releaseDate: string;
  releases: FlowRelease[];
};

/** 同一版本（含多语言、多架构、多镜像类型）归为一组，版本列表里只出现一次 */
function groupVersions(list: FlowRelease[]): VersionGroup[] {
  const map = new Map<string, VersionGroup>();
  for (const release of list) {
    const group = map.get(release.version);
    if (group) {
      group.releases.push(release);
      group.latest = group.latest || release.latest;
      continue;
    }
    map.set(release.version, {
      key: release.version,
      version: release.version,
      build: release.build,
      supportStatus: release.supportStatus,
      eol: release.eol,
      latest: release.latest,
      releaseDate: release.releaseDate,
      releases: [release],
    });
  }
  return Array.from(map.values()).sort((a, b) => {
    if (a.latest !== b.latest) return a.latest ? -1 : 1;
    return a.releaseDate < b.releaseDate ? 1 : -1;
  });
}

/** 步骤的三种状态：可交互、下一步预览（只露出第一张卡片的上沿）、未到达（不渲染） */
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
      className="stage mt-14 scroll-mt-24 md:mt-20"
    >
      <div className="flex justify-center">
        <span className="step-num">{index}</span>
      </div>
      <h2 className="step-title">{title}</h2>
      {hint ? <p className="step-hint">{hint}</p> : null}
      <div className="stage-reveal mt-6">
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

/** 浏览器语言 / CPU 架构只用来打“推荐”角标，不替用户做选择 */
function detectRecommendation(attr: AttrKey, values: string[]): string | null {
  if (typeof navigator === "undefined") return null;
  if (attr === "language") {
    const browser = navigator.language.toLowerCase();
    const wanted = browser.startsWith("zh") ? "zh-cn" : browser.startsWith("en") ? "en-us" : browser;
    return (
      values.find((value) => value.toLowerCase() === wanted) ??
      values.find((value) => value.toLowerCase().startsWith(wanted.slice(0, 2))) ??
      null
    );
  }
  if (attr === "arch") {
    const arm = /arm|aarch64/i.test(navigator.userAgent) || navigator.userAgent.includes("Macintosh");
    const name = values.find((value) => (arm ? /arm|aarch64/i : /x64|x86_64|amd64|x86/i).test(value));
    return name ?? null;
  }
  return null;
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
  const [picks, setPicks] = useState<Picks>({});
  const [tab, setTab] = useState<"supported" | "discontinued">("supported");

  const stageRefs = useRef<Record<string, HTMLElement | null>>({});
  const setStageRef = useCallback(
    (key: string) => (node: HTMLElement | null) => {
      stageRefs.current[key] = node;
    },
    [],
  );

  const familyName = families.find((item) => item.id === family)?.name ?? "";
  const familyProducts = family ? products.filter((p) => p.family === family) : [];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const allGroups = useMemo(() => (product ? groupVersions(product.releases) : []), [product]);
  const selectedGroup = vkey ? allGroups.find((g) => g.key === vkey) : undefined;

  const grouped = {
    supported: allGroups.filter((g) => g.supportStatus === "supported"),
    discontinued: allGroups.filter((g) => g.supportStatus === "discontinued"),
  };
  const activeGroups = product ? grouped[tab] : [];

  const attrs = useMemo<AttrKey[]>(
    () => (family ? (FAMILY_ATTRS[family] ?? ["edition", "arch"]) : []),
    [family],
  );

  /** 逐步收窄候选镜像，同时算出“这一步是否值得单独出现” */
  const { stepAttrs, attrOptions, release } = useMemo(() => {
    const stepList: AttrKey[] = [];
    const options: Partial<Record<AttrKey, { value: string; count: number }[]>> = {};
    if (!selectedGroup) return { stepAttrs: stepList, attrOptions: options, release: undefined };

    let pool = selectedGroup.releases;
    for (const attr of attrs) {
      const values = Array.from(new Set(pool.map((item) => item[attr]))).filter(Boolean);
      if (values.length > 1) {
        stepList.push(attr);
        options[attr] = values
          .map((value) => ({
            value,
            count: pool.filter((item) => item[attr] === value).length,
          }))
          .sort((a, b) => b.count - a.count);
      }
      const picked = picks[attr];
      if (picked) pool = pool.filter((item) => item[attr] === picked);
    }

    const ready = stepList.every((attr) => Boolean(picks[attr]));
    return { stepAttrs: stepList, attrOptions: options, release: ready ? pool[0] : undefined };
  }, [selectedGroup, attrs, picks]);

  const attrLabel = (attr: AttrKey) => {
    if (attr === "build") return dict.flow.stepBuild;
    if (attr === "language") return dict.flow.stepLanguage;
    if (attr === "arch") return dict.flow.stepArch;
    return family === "linux" ? dict.flow.stepMedia : dict.flow.stepEdition;
  };

  const attrDisplay = (attr: AttrKey, value: string) => {
    if (attr === "language") {
      const hit = selectedGroup?.releases.find((item) => item.language === value);
      return hit ? `${hit.languageName}` : value;
    }
    return value;
  };

  // 1 类别 → 2 系统 → 3 版本 → 4..N 各类属性 → 下载
  const stageKeys = ["family", "os", "version", ...stepAttrs, "download"];
  const doneMap: Record<string, boolean> = {
    family: Boolean(family),
    os: Boolean(slug),
    version: Boolean(vkey),
    download: Boolean(release),
  };
  for (const attr of stepAttrs) doneMap[attr] = Boolean(picks[attr]);
  const currentIdx = stageKeys.findIndex((key) => !doneMap[key]);
  const activeIdx = currentIdx === -1 ? stageKeys.length - 1 : currentIdx;
  const stateOf = (idx: number): StageState =>
    idx <= activeIdx ? "active" : idx === activeIdx + 1 ? "peek" : "hidden";

  const downloadIndex = 4 + stepAttrs.length;

  // 展开发生在目标步骤自己的位置，标题不动，所以按顶部对齐滚动是稳定的
  useEffect(() => {
    if (currentIdx <= 0) return;
    const key = stageKeys[currentIdx];
    const el = stageRefs.current[key];
    if (el) smoothScrollTo(el, "start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, stageKeys.length]);

  useEffect(() => {
    const onPick = (event: Event) => {
      const picked = products.find(
        (item) => item.slug === (event as CustomEvent<{ slug?: string }>).detail?.slug,
      );
      if (!picked) return;
      setFamily(picked.family);
      setSlug(picked.slug);
      // 快捷入口直接落到最推荐的那个版本，少点一步
      const groups = groupVersions(picked.releases);
      const target = groups.find((group) => group.latest) ?? groups[0];
      setVkey(target?.key ?? null);
      setPicks({});
      setTab(target?.supportStatus ?? "supported");
    };
    window.addEventListener("isolib:pick", onPick);
    return () => window.removeEventListener("isolib:pick", onPick);
  }, [products]);

  function restart() {
    setFamily(null);
    setSlug(null);
    setVkey(null);
    setPicks({});
    setTab("supported");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseVersion(group: VersionGroup) {
    setVkey(group.key);
    setTab(group.supportStatus);
    setPicks({});
  }

  const metaRows: { label: string; value: React.ReactNode }[] = [];
  if (release) {
    metaRows.push(
      { label: dict.flow.step1, value: familyName },
      { label: dict.flow.step2, value: product?.name ?? "" },
      { label: dict.flow.step3, value: versionLabel(locale, release.version) },
    );
    if (!stepAttrs.includes("build") && family !== "linux" && release.build) {
      metaRows.push({ label: dict.flow.stepBuild, value: release.build });
    }
    for (const attr of stepAttrs) {
      metaRows.push({ label: attrLabel(attr), value: attrDisplay(attr, release[attr]) });
    }
    metaRows.push({
      label: dict.release.sha,
      value: release.sha256 ? (
        <span className="flex items-center justify-end gap-2">
          <span className="break-all font-mono text-[0.875rem]">{release.sha256}</span>
          <CopyButton value={release.sha256} compact label={dict.release.copySha} />
        </span>
      ) : (
        <span className="text-amber-600">{dict.release.shaMissing}</span>
      ),
    });
    metaRows.push({ label: dict.release.size, value: release.size });
  }

  return (
    <div className="container-flow pb-16 pt-10 md:pt-12">
      {/* 1 · 类别 */}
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
              setPicks({});
            }}
            className="option-pill"
          >
            <span className="option-radio" />
            <FamilyIcon family={item.id} className="size-10" />
            <span className="flex-1 font-bold">{item.name}</span>
            <span className="text-[0.875rem] font-medium text-ink-400">{item.count}</span>
          </button>
        ))}
      </Stage>

      {/* 2 · 操作系统 */}
      <Stage
        index={2}
        title={dict.flow.step2}
        hint={family ? dict.flow.hint2(familyProducts.length) : dict.flow.ghost2}
        state={stateOf(1)}
        innerRef={setStageRef("os")}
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
                setPicks({});
                setTab("supported");
              }}
              className="option-pill"
            >
              <span className="option-radio" />
              <ProductMark slug={item.slug} family={item.family} className="size-10" />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{item.name}</span>
                <span className="mt-0.5 block truncate text-[0.875rem] font-normal text-ink-500">
                  {item.tagline}
                </span>
              </span>
            </button>
          ))
        ) : (
          <PlaceholderRows count={2} />
        )}
      </Stage>

      {/* 3 · 版本 */}
      <Stage
        index={3}
        title={dict.flow.step3}
        hint={product ? dict.flow.hint3(allGroups.length) : undefined}
        state={stateOf(2)}
        innerRef={setStageRef("version")}
      >
        {product ? (
          <>
            {grouped.discontinued.length ? (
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
            ) : null}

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
                      {[
                        group.build && group.build !== group.version ? group.build : null,
                        dict.flow.variantCount(group.releases.length),
                        group.eol ? `${dict.release.eol} ${group.eol}` : null,
                      ]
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

      {/* 4..N · 构建 / 版本类型(镜像类型) / 语言 / 架构，按系统动态出现 */}
      {vkey
        ? stepAttrs.map((attr) => {
            const idx = stageKeys.indexOf(attr) + 1;
            const values = attrOptions[attr] ?? [];
            const recommended = detectRecommendation(
              attr,
              values.map((item) => item.value),
            );
            return (
              <Stage
                key={attr}
                index={idx}
                title={attrLabel(attr)}
                hint={dict.flow.hintAttr(values.length)}
                state={stateOf(stageKeys.indexOf(attr))}
                innerRef={setStageRef(attr)}
              >
                {values.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    data-selected={picks[attr] === item.value}
                    onClick={() => setPicks((prev) => ({ ...prev, [attr]: item.value }))}
                    className="option-pill"
                  >
                    <span className="option-radio" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{attrDisplay(attr, item.value)}</span>
                        {attr === "language" && item.value !== attrDisplay(attr, item.value) ? (
                          <span className="text-[0.8125rem] font-medium uppercase tracking-wide text-ink-400">
                            {item.value}
                          </span>
                        ) : null}
                        {recommended === item.value && picks[attr] !== item.value ? (
                          <span className="rounded bg-amethyst-50 px-2 py-px text-[0.75rem] font-semibold text-amethyst-600">
                            {dict.flow.recommended}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-[0.875rem] text-ink-400">
                        {dict.flow.variantCount(item.count)}
                      </span>
                    </span>
                  </button>
                ))}
              </Stage>
            );
          })
        : null}

      {/* 下载 */}
      <Stage
        index={downloadIndex}
        title={dict.flow.step4}
        hint={dict.flow.hintDownload}
        state={stateOf(stageKeys.indexOf("download"))}
        innerRef={setStageRef("download")}
        wide
      >
        {release ? (
          <div className="download-card">
            <dl>
              {metaRows.map((row) => (
                <div className="meta-row" key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>

            <div className="border-t border-[#eff5fb] px-5 py-4">
              <p className="flex items-center gap-2 text-[1.0625rem] font-bold text-amethyst-600">
                <Download className="size-4" strokeWidth={2.2} />
                {dict.flow.downloadLink} · {release.links.length}
              </p>

              <div className="mt-3 space-y-4">
                {release.links.map((link) => {
                  const pansite = link.kind === "pansite";
                  return (
                    <div key={link.id}>
                      {link.status === "dead" ? (
                        <span className="dl-btn" data-dead="true">
                          <Download className="size-[1.15rem] shrink-0" strokeWidth={2.2} />
                          <span className="dl-file">{release.filename}</span>
                          <span className="shrink-0 text-[0.8125rem]">{dict.flow.dead}</span>
                        </span>
                      ) : (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="dl-btn"
                        >
                          <Download className="size-[1.15rem] shrink-0" strokeWidth={2.2} />
                          <span className="dl-file">{release.filename}</span>
                          <ArrowUpRight className="size-4 shrink-0 opacity-70" />
                        </a>
                      )}
                      <p className="dl-src">
                        <span className="text-ink-400">{pansite ? dict.flow.service : dict.flow.server}：</span>
                        <span className="font-medium text-ink-700">
                          {pansite ? link.providerName : urlHost(link.url)}
                        </span>
                        {pansite && link.requiresSignin ? (
                          <span className="text-amber-600"> · {dict.flow.signin}</span>
                        ) : null}
                        {link.accessCode ? (
                          <span className="text-ink-400"> · {dict.flow.accessCode(link.accessCode)}</span>
                        ) : null}
                        {link.status === "unchecked" ? (
                          <span className={cn(" · ", statusTone.unchecked)}>
                            {statusNames[locale].unchecked}
                          </span>
                        ) : null}
                      </p>
                    </div>
                  );
                })}
                {release.links.length === 0 ? (
                  <p className="option-pill cursor-default justify-center text-ink-400">{dict.flow.dead}</p>
                ) : null}
              </div>

              <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-ink-400">
                <ProviderBadge provider={release.links[0]?.provider ?? "official"} className="size-7" />
                <span>
                  {dict.release.sha}: {release.sha256 ? dict.release.shaOk : dict.release.shaMissing}
                </span>
                <a
                  href={release.official}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-amethyst-600 hover:underline"
                >
                  {dict.release.officialPage}
                </a>
              </p>

              <details className="status-note mt-4">
                <summary>{dict.release.statusNoteTitle}</summary>
                <p>{dict.release.statusNote}</p>
              </details>
            </div>
          </div>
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
                setPicks({});
                setVkey(null);
                smoothScrollTo(stageRefs.current.version, "start");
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
