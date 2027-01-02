"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Copy, Download, ExternalLink, RotateCcw, Shuffle } from "lucide-react";
import { CopyButton } from "./copy-button";
import { FamilyIcon } from "./family-icon";
import { ProductMark } from "./product-icon";
import { ToolDownloadCard } from "./tool-download-card";
import { sortToolArchs, toolArchLabel } from "@/lib/tool-arch";
import { isToolRetired } from "@/lib/tool-status";
import {
  collectToolVariants,
  toolVariantLabel,
  toolVariantNote,
} from "@/lib/tool-variant";
import flowConfigRaw from "@/data/site/flow.json";
import { cn, copyText, smoothScrollTo, urlHost } from "@/lib/utils";
import { channelLabel, editionLabel, statusNames, t, versionLabel, type Locale } from "@/lib/i18n";
import { loadMirrorRegistry, loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import type { VaultMirrorRegistry } from "@/lib/vault-shared";
import type { ToolPublicLink, ToolStatus } from "@/lib/types";

export type FlowLink = {
  id: string;
  provider: string;
  providerName: string;
  /** 网盘 / 镜像站 / 官方直链 / P2P（ED2K、BT）/ 原版索引，决定按钮下方文案与排序 */
  kind: "pansite" | "mirror" | "official" | "p2p" | "index";
  linkType?: "share" | "direct" | "magnet" | "ed2k" | "torrent";
  homepage?: string | null;
  accessCode: string | null;
  status: "active" | "dead" | "unchecked";
  requiresSignin: boolean;
  note: string;
};

type ReadyFlowLink = FlowLink & { url: string };

export type FlowRelease = {
  id: string;
  version: string;
  build: string;
  channel: string;
  codename?: string | null;
  edition: string;
  arch: string;
  language: string;
  languageName: string;
  filename: string;
  size: string;
  sha256: string | null;
  sha512?: string | null;
  latest: boolean;
  supportStatus: "supported" | "discontinued";
  eol: string | null;
  releaseDate: string;
  notes?: string;
  href: string;
  vaultToken: string;
  links: FlowLink[];
};

export type FlowTool = {
  version: string;
  status: ToolStatus;
  statusLabel: string;
  license?: string | null;
  homepage?: string | null;
  repoUrl?: string | null;
  releaseUrl?: string | null;
  downloadPage?: string | null;
  vaultToken: string;
  links: ToolPublicLink[];
  steps: string[];
  notes?: string | null;
  hasLinks: boolean;
  publishedAt?: string | null;
};

export type FlowProduct = {
  slug: string;
  name: string;
  family: string;
  tagline: string;
  href: string;
  releases: FlowRelease[];
  /** 工具类产品（激活工具 / Office Tool Plus）走独立的工具下载阶段，不套用 ISO 选项流程 */
  tool?: FlowTool;
};

export type FlowFamily = { id: string; name: string; zh: string; count: number };

const statusTone: Record<FlowLink["status"], string> = {
  active: "text-emerald-600",
  dead: "text-rose-600",
  unchecked: "text-amber-600",
};

/**
 * 步骤顺序不再写死在组件里，全部来自 data/site/flow.json：
 * attrs 按系统给默认顺序，products 可以给单个产品覆盖，alwaysShow 里的步骤即使只有一个取值也显示，
 * labels 换步骤名（Linux 的 edition 叫“镜像类型”），editionNotes 给版本类型写包含哪些 SKU。
 */
type AttrKey = "build" | "edition" | "language" | "arch";
type Picks = Partial<Record<AttrKey, string>>;
type Text = { cn: string; en: string };

type FlowConfig = {
  attrs: Record<string, string[]>;
  products?: Record<string, string[]>;
  alwaysShow?: string[];
  labels?: Record<string, Record<string, Text>>;
  valueLabels?: Record<string, Record<string, Text>>;
  editionNotes?: Record<string, Text>;
};

const flowConfig = flowConfigRaw as FlowConfig;

type VersionGroup = {
  key: string;
  version: string;
  build: string;
  channel: string;
  codename: string | null;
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
      channel: release.channel,
      codename: release.codename ?? null,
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
      className="stage"
    >
      <div className="flex justify-center">
        <span className="step-num">{index}</span>
      </div>
      <h2 className="step-title">{title}</h2>
      {hint ? <p className="step-hint">{hint}</p> : null}
      <div className="stage-reveal">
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
function PlaceholderRows({ count = 1 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="option-pill cursor-default">
          <span className="option-radio" />
        </div>
      ))}
    </>
  );
}

/** 版本副标题只给绝对日期，不算“还剩几年”，页面不会随日期漂移 */
function eosLine(locale: Locale, eol: string | null): string {
  if (!eol) return "";
  const end = new Date(`${eol}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return "";
  const dateText = new Intl.DateTimeFormat(locale === "cn" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  }).format(end);
  if (end.getTime() < Date.now()) {
    return locale === "cn" ? `已于 ${dateText} 停止支持` : `EOS ${dateText}`;
  }
  return locale === "cn" ? `支持至 ${dateText}` : `Supported until ${dateText}`;
}

/** 系统列表按名称 A-Z 排（Linux 发行版用它，Windows 保持运营顺序） */
function sortByName<T extends { name: string }>(list: T[], locale: Locale): T[] {
  return list
    .slice()
    .sort((a, b) =>
      a.name.localeCompare(b.name, locale === "cn" ? "zh-Hans-CN" : "en", {
        numeric: true,
        sensitivity: "base",
      }),
    );
}

/** 版本构建的日期，放在构建号下面当说明 */
function buildDate(locale: Locale, releaseDate: string): string {
  const date = new Date(`${releaseDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale === "cn" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: locale === "cn" ? "numeric" : "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** 镜像站注册表：每个站记录自己确实提供的 ISO 目录，避免给出死链（由 scripts/probe_mirrors.py 实测生成） */
type MirrorSite = VaultMirrorRegistry["sites"][number];
type MirrorRegistry = VaultMirrorRegistry;

/** 一条可选下载源：解密后的原始直链 + 按注册表补出来的镜像入口 */
type Source = ReadyFlowLink & {
  host: string;
  region: string;
  priority: number;
};

function buildSources(
  links: ReadyFlowLink[],
  locale: Locale,
  mirrorRegistry: VaultMirrorRegistry,
): Source[] {
  const sites = mirrorRegistry.sites;
  const byId = new Map(sites.map((site) => [site.id, site]));
  const out: Source[] = [];
  for (const link of links) {
    const site = byId.get(link.provider);
    const p2pLabel =
      link.linkType === "ed2k" ? "ED2K" : link.linkType === "torrent" ? "BT 种子" : "BT 磁力";
    out.push({
      ...link,
      host:
        link.kind === "pansite"
          ? link.providerName
          : link.kind === "p2p"
            ? `${link.providerName} · ${p2pLabel}`
            : link.kind === "index"
              ? link.providerName
              : urlHost(link.url),
      region:
        link.kind === "pansite"
          ? "drive"
          : link.kind === "p2p"
            ? "p2p"
            : link.kind === "index"
              ? "index"
              : (site?.region ?? (link.kind === "official" ? "official" : "cn-cloud")),
      priority:
        link.kind === "official"
          ? 0
          : link.kind === "index"
            ? 3
            : link.kind === "p2p"
              ? 4
              : (site?.priority ?? 5),
    });
  }
  const template = links.find(
    (link) =>
      link.kind !== "pansite" &&
      link.kind !== "index" &&
      link.kind !== "p2p" &&
      /^https?:/i.test(link.url),
  );
  if (!template) return out.sort((a, b) => a.priority - b.priority);
  let pathname = "";
  try {
    pathname = new URL(template.url).pathname;
  } catch {
    return out.sort((a, b) => a.priority - b.priority);
  }
  const segment = pathname.split("/").filter(Boolean)[0] ?? "";
  const have = new Set(out.map((item) => item.provider));
  for (const site of sites) {
    if (have.has(site.id) || !site.prefixes.includes(segment)) continue;
    out.push({
      ...template,
      id: `${site.id}-${segment}`,
      provider: site.id,
      providerName: locale === "cn" ? site.name.cn : site.name.en,
      kind: "mirror",
      url: `https://${site.host}${pathname}`,
      accessCode: null,
      status: "unchecked",
      requiresSignin: false,
      note: "",
      host: site.host,
      region: site.region,
      priority: site.priority,
    });
  }
  return out.sort((a, b) => a.priority - b.priority);
}

/** 拿 HEAD 请求测往返时间：每次进到下载步骤、每次打开面板都会重新测，不写死 */
async function probeSource(source: Source): Promise<{ id: string; ms: number | null }> {
  // 原版索引与 P2P 不做自动探测：避免对第三方索引站发起额外自动请求
  if (source.kind === "index" || source.kind === "p2p") return { id: source.id, ms: null };
  if (typeof window === "undefined" || !/^https?:/i.test(source.url)) return { id: source.id, ms: null };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  const start = performance.now();
  try {
    await fetch(source.url, {
      method: "HEAD",
      mode: "no-cors",
      cache: "no-store",
      redirect: "follow",
      signal: ctrl.signal,
    });
    return { id: source.id, ms: Math.round(performance.now() - start) };
  } catch {
    return { id: source.id, ms: null };
  } finally {
    clearTimeout(timer);
  }
}

function msText(ms: number | null | undefined, timeout: string): string {
  if (ms === null) return timeout;
  if (typeof ms === "number") return `${ms}ms`;
  return "";
}

/** 下载服务器：写在 “Server：” 后面的一小段可点文字，点开先给常用几个，想看全部再展开抽屉 */
function ServerPicker({
  labels,
  registry,
  sources,
  activeId,
  bestId,
  msMap,
  probing,
  onPick,
  onReprobe,
}: {
  labels: {
    prefix: string;
    title: string;
    fastest: string;
    mirror: string;
    official: string;
    drive: string;
    p2p: string;
    index: string;
    all: string;
    more: string;
    measuring: string;
    timeout: string;
    search: string;
    foot: string;
  };
  registry: MirrorRegistry;
  sources: Source[];
  activeId: string;
  bestId: string | null;
  msMap: Record<string, number | null>;
  probing: boolean;
  onPick: (id: string) => void;
  onReprobe: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [q, setQ] = useState("");
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  const box = useRef<HTMLDivElement | null>(null);
  const active = sources.find((item) => item.id === activeId) ?? sources[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheet(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [sheet]);

  const kindText = (item: Source) =>
    item.kind === "pansite"
      ? labels.drive
      : item.kind === "p2p"
        ? labels.p2p
        : item.kind === "index"
          ? labels.index
          : item.kind === "mirror"
            ? labels.mirror
            : labels.official;

  const ranked = useMemo(() => {
    return sources
      .slice()
      .sort((a, b) => {
        const ma = msMap[a.id];
        const mb = msMap[b.id];
        const va = typeof ma === "number" ? ma : Number.POSITIVE_INFINITY;
        const vb = typeof mb === "number" ? mb : Number.POSITIVE_INFINITY;
        if (va !== vb) return va - vb;
        return a.priority - b.priority;
      });
  }, [sources, msMap]);

  const reachable = ranked.filter((item) => msMap[item.id] !== null);
  const quick = (reachable.length >= 4 ? reachable : ranked).slice(0, 8);
  const activeMs = msMap[active?.id ?? ""];

  const groups = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    const list = ranked.filter((item) => {
      if (!keyword) return true;
      return [item.host, item.providerName].join(" ").toLowerCase().includes(keyword);
    });
    const order = [...registry.regions.map((r) => r.id), "drive", "index", "p2p", "official"];
    return order
      .map((id) => ({
        id,
        label:
          id === "drive"
            ? labels.drive
            : id === "p2p"
              ? labels.p2p
              : id === "index"
                ? labels.index
                : id === "official"
                  ? labels.official
                  : (() => {
                      const region = registry.regions.find((r) => r.id === id);
                      return region ? region.cn : id;
                    })(),
        items: list.filter((item) => item.region === id),
      }))
      .filter((group) => group.items.length);
  }, [ranked, q, labels.drive, labels.index, labels.official, labels.p2p, registry.regions]);

  const row = (item: Source, onSelect: () => void) => (
    <button
      key={item.id}
      type="button"
      role="option"
      aria-selected={item.id === activeId}
      data-active={item.id === activeId}
      className="dl-src-opt"
      onClick={onSelect}
    >
      <span className="min-w-0 flex-1 truncate text-left">{item.host}</span>
      {item.id === bestId ? <span className="dl-src-opt-tag is-best">{labels.fastest}</span> : null}
      <span className="dl-src-opt-ms">{msText(msMap[item.id], labels.timeout)}</span>
      <span className="dl-src-opt-tag">{kindText(item)}</span>
    </button>
  );

  return (
    <div className="dl-src" ref={box}>
      <span className="dl-src-prefix">{labels.prefix}：</span>
      <button
        type="button"
        className="dl-src-pick"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dl-src-host">{active?.host ?? ""}</span>
        {activeId === bestId ? <span className="dl-src-flag">{labels.fastest}</span> : null}
        {probing && typeof activeMs !== "number" ? (
          <span className="dl-src-ms">{labels.measuring}</span>
        ) : msText(activeMs, labels.timeout) ? (
          <span className="dl-src-ms">{msText(activeMs, labels.timeout)}</span>
        ) : null}
        <ChevronDown className={open ? "dl-src-caret is-open" : "dl-src-caret"} />
      </button>

      {open ? (
        <div className="dl-src-panel" role="listbox">
          <p className="dl-src-panel-head">{labels.title}</p>
          {quick.map((item) =>
            row(item, () => {
              onPick(item.id);
              setOpen(false);
            }),
          )}
          <button
            type="button"
            className="dl-src-more"
            onClick={() => {
              setOpen(false);
              setSheet(true);
            }}
          >
            {labels.all.replace("{n}", String(sources.length))} →
          </button>
        </div>
      ) : null}

      {sheet ? (
        <div className="dl-sheet-mask" onMouseDown={(event) => event.target === event.currentTarget && setSheet(false)}>
          <div className="dl-sheet" role="dialog" aria-modal="true" aria-label={labels.title}>
            <div className="dl-sheet-head">
              <input
                className="dl-sheet-search"
                value={q}
                placeholder={labels.search}
                onChange={(event) => setQ(event.target.value)}
                autoFocus
              />
              <button
                type="button"
                className="dl-sheet-retry"
                onClick={onReprobe}
                disabled={probing}
                data-busy={probing || undefined}
              >
                {probing ? labels.measuring : labels.more}
              </button>
            </div>
            <div className="dl-sheet-body">
              {groups.map((group) => (
                <section
                  key={group.id}
                  className="dl-sheet-group"
                  data-folded={folded[group.id] ? "true" : undefined}
                >
                  <h4>
                    <button
                      type="button"
                      className="dl-sheet-fold"
                      aria-expanded={!folded[group.id]}
                      onClick={() =>
                        setFolded((prev) => ({ ...prev, [group.id]: !prev[group.id] }))
                      }
                    >
                      {group.label}
                      <span>{group.items.length}</span>
                      <ChevronDown
                        style={{ transform: folded[group.id] ? "rotate(-90deg)" : "none" }}
                        className="dl-sheet-fold-caret"
                      />
                    </button>
                  </h4>
                  {(folded[group.id] ? [] : group.items).map((item) =>
                    row(item, () => {
                      onPick(item.id);
                      setSheet(false);
                    }),
                  )}
                </section>
              ))}
              {!groups.length ? <p className="dl-sheet-empty">{labels.search}</p> : null}
            </div>
            <p className="dl-sheet-foot">{labels.foot}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** 自绘下拉：原生 select 在移动端和桌面端样式都不听使唤，这里自己做面板 */
function Dropdown({
  label,
  placeholder,
  value,
  options,
  onChange,
  disabled,
  inline,
}: {
  label: string;
  placeholder: string;
  value: string | null;
  options: { value: string; label: string; hint?: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  /** 行内样式：挂在 “Server：” 后面当小按钮用，不占一整行 */
  inline?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const current = options.find((item) => item.value === value);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="dropdown" ref={box}>
      <button
        type="button"
        className="dropdown-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        <span className={current ? "dropdown-value" : "dropdown-placeholder"}>
          {current ? current.label : placeholder}
        </span>
        <ChevronDown className={open ? "dropdown-caret is-open" : "dropdown-caret"} />
      </button>
      {open ? (
        <div
          className={inline ? "dropdown-panel dropdown-panel-src" : "dropdown-panel"}
          role="listbox"
          aria-label={label}
        >
          <div className="dropdown-list">
            {options.map((item) => (
              <button
                key={item.value}
                type="button"
                role="option"
                aria-selected={item.value === value}
                data-active={item.value === value}
                className="dropdown-option"
                onClick={() => {
                  onChange(item.value);
                  setOpen(false);
                }}
              >
                <span className="min-w-0 flex-1 text-left">{item.label}</span>
                {item.hint ? <span className="dropdown-hint">{item.hint}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function FlowSteps({
  locale,
  families,
  products,
  mirrorToken,
}: {
  locale: Locale;
  families: FlowFamily[];
  products: FlowProduct[];
  mirrorToken: string;
}) {
  const dict = t(locale);
  const [mirrorRegistry, setMirrorRegistry] = useState<MirrorRegistry | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [slug, setSlug] = useState<string | null>(null);
  const [toolArch, setToolArch] = useState<string | null>(null);
  const [toolVariant, setToolVariant] = useState<string | null>(null);
  const [vkey, setVkey] = useState<string | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const [tab, setTab] = useState<"all" | "supported" | "discontinued">("all");
  const [chan, setChan] = useState<string | null>(null);
  const [osTab, setOsTab] = useState<"all" | "supported" | "discontinued">("all");
  const [linkId, setLinkId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [msMap, setMsMap] = useState<Record<string, number | null>>({});
  const [probing, setProbing] = useState(false);
  const [probeTick, setProbeTick] = useState(0);
  const [vaultState, setVaultState] = useState<{
    token: string;
    urls: Record<string, string>;
  } | null>(null);
  const [vaultError, setVaultError] = useState(false);
  const [scrollTick, setScrollTick] = useState(0);

  const stageRefs = useRef<Record<string, HTMLElement | null>>({});
  const lastScroll = useRef(-1);
  /** 每次用户主动选择都强制重新计算下一步并滚动，即使用户先手动滚回了上面的步骤 */
  const requestScroll = useCallback(() => {
    lastScroll.current = -1;
    setScrollTick((value) => value + 1);
  }, []);
  const setStageRef = useCallback(
    (key: string) => (node: HTMLElement | null) => {
      stageRefs.current[key] = node;
    },
    [],
  );

  const familyName = families.find((item) => item.id === family)?.name ?? "";
  const familyProducts = (family ? products.filter((p) => p.family === family) : []).slice().sort(
    (a, b) => (family === "linux" ? a.name.localeCompare(b.name, "en") : 0),
  );
  const supportsProduct = (item: FlowProduct) =>
    item.tool
      ? !isToolRetired(item.tool.status)
      : item.releases.some((r) => r.supportStatus === "supported");
  const osGroups = {
    all: familyProducts,
    supported: familyProducts.filter(supportsProduct),
    discontinued: familyProducts.filter((p) => !supportsProduct(p)),
  };
  const osVisible = family === "linux" ? sortByName(osGroups[osTab], locale) : osGroups[osTab];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const tool = product?.tool;
  const allGroups = useMemo(() => (product ? groupVersions(product.releases) : []), [product]);
  const toolArchs = useMemo(() => {
    if (!tool) return [];
    return sortToolArchs(
      Array.from(
        new Set(
          tool.links
            .map((link) => link.arch)
            .filter((value): value is string => Boolean(value)),
        ),
      ),
    );
  }, [tool]);
  const activeToolArch = toolArch && toolArchs.includes(toolArch) ? toolArch : null;
  const toolVariants = useMemo(() => {
    if (!tool) return [];
    const pool = activeToolArch
      ? tool.links.filter((link) => !link.arch || link.arch === activeToolArch)
      : tool.links;
    return collectToolVariants(pool);
  }, [tool, activeToolArch]);
  const activeToolVariant = toolVariant
    ? toolVariants.find((item) => item.key === toolVariant) ?? null
    : null;
  const selectedGroup = vkey ? allGroups.find((g) => g.key === vkey) : undefined;

  const grouped = {
    all: allGroups,
    supported: allGroups.filter((g) => g.supportStatus === "supported"),
    discontinued: allGroups.filter((g) => g.supportStatus === "discontinued"),
  };
  const activeGroups = product ? grouped[tab] : [];
  /** 版本再按频道分段：Ubuntu 是 LTS / Interim，Debian 是 stable / oldstable / testing ... */
  const channelTabs = Array.from(new Set(activeGroups.map((g) => g.channel).filter(Boolean)));
  const chanKey = chan && channelTabs.includes(chan) ? chan : null;
  const visibleGroups = chanKey ? activeGroups.filter((g) => g.channel === chanKey) : activeGroups;
  const chanLabel = (value: string) => {
    if (locale === "cn" && slug === "centos" && value === "Rolling") return "Stream版";
    return channelLabel(locale, value);
  };

  const attrs = useMemo<AttrKey[]>(() => {
    if (!family) return [];
    const list =
      (slug && flowConfig.products?.[slug]) || flowConfig.attrs[family] || ["edition", "arch"];
    return list as AttrKey[];
  }, [family, slug]);

  /** 逐步收窄候选镜像；“这一批里只有一个取值”的关键步骤也照样显示，跟 os.click 一致 */
  const { stepAttrs, attrOptions, release } = useMemo(() => {
    const stepList: AttrKey[] = [];
    const options: Partial<Record<AttrKey, { value: string; count: number }[]>> = {};
    if (!selectedGroup) return { stepAttrs: stepList, attrOptions: options, release: undefined };

    let pool = selectedGroup.releases;
    for (const attr of attrs) {
      const values = Array.from(new Set(pool.map((item) => item[attr]))).filter(Boolean);
      const forced = (flowConfig.alwaysShow ?? []).includes(attr);
      if (values.length > 1 || (forced && values.length === 1)) {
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
    const custom = family ? flowConfig.labels?.[family]?.[attr] : undefined;
    if (custom) return custom[locale];
    if (attr === "build") return dict.flow.stepBuild;
    if (attr === "language") return dict.flow.stepLanguage;
    if (attr === "arch") return dict.flow.stepArch;
    return dict.flow.stepEdition;
  };

  const attrDisplay = (attr: AttrKey, value: string) => {
    if (attr === "language") {
      const hit = selectedGroup?.releases.find((item) => item.language === value);
      return hit ? `${hit.languageName}` : value;
    }
    const custom = flowConfig.valueLabels?.[attr]?.[value];
    return custom ? custom[locale] : attr === "edition" ? editionLabel(locale, value) : value;
  };

  const attrNote = (attr: AttrKey, value: string) => {
    if (attr !== "edition") return "";
    const note = flowConfig.editionNotes?.[value];
    return note ? note[locale] : "";
  };

  // 1 类别 → 2 系统/工具 → 3 版本 → 4..N 各类属性 → 下载；工具类产品按架构 / 下载类型进入下载阶段
  const isTool = Boolean(tool);
  const toolArchRequired = Boolean(tool && toolArchs.length > 1);
  const toolVariantRequired = Boolean(tool && toolVariants.length > 1);
  const stageKeys = isTool
    ? [
        "family",
        "os",
        ...(toolArchRequired ? ["toolArch"] : []),
        ...(toolVariantRequired ? ["toolVariant"] : []),
        "download",
      ]
    : ["family", "os", "version", ...stepAttrs, "download"];
  const doneMap: Record<string, boolean> = isTool
    ? {
        family: Boolean(family),
        os: Boolean(slug && tool),
        ...(toolArchRequired ? { toolArch: Boolean(activeToolArch) } : {}),
        ...(toolVariantRequired ? { toolVariant: Boolean(activeToolVariant) } : {}),
        download: Boolean(
          tool &&
            (!toolArchRequired || activeToolArch) &&
            (!toolVariantRequired || activeToolVariant),
        ),
      }
    : {
        family: Boolean(family),
        os: Boolean(slug),
        version: Boolean(vkey),
        download: Boolean(release),
      };
  if (!isTool) {
    for (const attr of stepAttrs) doneMap[attr] = Boolean(picks[attr]);
  }
  const currentIdx = stageKeys.findIndex((key) => !doneMap[key]);
  const activeIdx = currentIdx === -1 ? stageKeys.length - 1 : currentIdx;
  const stateOf = (idx: number): StageState =>
    idx <= activeIdx ? "active" : idx === activeIdx + 1 ? "peek" : "hidden";

  const downloadIndex = 4 + stepAttrs.length;
  const toolVariantStepIndex = 3 + (toolArchRequired ? 1 : 0);
  const toolDownloadIndex = 3 + (toolArchRequired ? 1 : 0) + (toolVariantRequired ? 1 : 0);

  // 选了类别或系统、但还没选版本时，下一步先露出“版本类型”的占位，不要直接露出下载
  const previewAttr: AttrKey | null = !isTool && family && slug && !vkey ? stepAttrs[0] ?? null : null;

  // 选完最后一步也要滚到下载：currentIdx 为 -1（全都选完）时目标就是最后一段
  useEffect(() => {
    const target = currentIdx === -1 ? stageKeys.length - 1 : currentIdx;
    if (target <= 0 || lastScroll.current === target) return;
    lastScroll.current = target;
    const key = stageKeys[target];
    const el = stageRefs.current[key];
    if (el) smoothScrollTo(el, "start");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, stageKeys.length, scrollTick]);

  useEffect(() => {
    const select = (detail: { slug?: string; family?: string }) => {
      if (detail.slug) {
        const picked = products.find((item) => item.slug === detail.slug);
        if (picked) {
          setFamily(picked.family);
          setSlug(picked.slug);
          // 快捷入口直接落到最推荐的那个版本，少点一步
          const groups = groupVersions(picked.releases);
          const target = groups.find((group) => group.latest) ?? groups[0];
          setVkey(target?.key ?? null);
          setPicks({});
          setToolArch(null);
          setToolVariant(null);
          setTab("all");
          setOsTab("all");
          requestScroll();
          return true;
        }
      }
      if (detail.family && families.some((family) => family.id === detail.family)) {
        setFamily(detail.family);
        setSlug(null);
        setVkey(null);
        setPicks({});
        setToolArch(null);
        setToolVariant(null);
        setTab("all");
        setOsTab("all");
        requestScroll();
        return true;
      }
      return false;
    };
    const onPick = (event: Event) => {
      select((event as CustomEvent<{ slug?: string; family?: string }>).detail ?? {});
    };
    window.addEventListener("isolib:pick", onPick);

    // 从其他页面的页脚快捷入口跳回首页时，读取 ?pick= 并自动选中，随后清掉参数
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("pick");
    if (initial && select({ slug: initial, family: initial })) {
      params.delete("pick");
      const search = params.toString();
      window.history.replaceState(
        null,
        "",
        window.location.pathname + (search ? `?${search}` : "") + window.location.hash,
      );
    }
    return () => window.removeEventListener("isolib:pick", onPick);
  }, [products, families, requestScroll]);

  function restart() {
    setFamily(null);
    setSlug(null);
    setVkey(null);
    setPicks({});
    setToolArch(null);
    setToolVariant(null);
    setTab("all");
    setOsTab("all");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseVersion(group: VersionGroup) {
    setVkey(group.key);
    // 不再按浏览器语言自动预选，语言由用户手动选择
    setPicks({});
    requestScroll();
  }

  // 镜像站模板与下载地址都以加密分片下发，进入页面后再解密，源码/HTML 中不出现明文地址。
  useEffect(() => {
    let alive = true;
    loadMirrorRegistry(mirrorToken)
      .then((registry) => {
        if (alive) setMirrorRegistry(registry);
      })
      .catch(() => {
        // 镜像模板解密失败时仍保留数据里的原始直链，不影响下载
        if (alive) setMirrorRegistry({ regions: [], sites: [] });
      });
    return () => {
      alive = false;
    };
  }, [mirrorToken]);

  const activeVaultToken = release?.vaultToken ?? null;
  const vaultUrls =
    release && vaultState?.token === activeVaultToken ? vaultState.urls : null;

  useEffect(() => {
    if (!activeVaultToken) {
      setVaultState(null);
      setVaultError(false);
      return;
    }
    let alive = true;
    setVaultError(false);
    loadReleaseVault(activeVaultToken)
      .then((urls) => {
        if (alive) setVaultState({ token: activeVaultToken, urls });
      })
      .catch(() => {
        if (alive) {
          setVaultState(null);
          setVaultError(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [activeVaultToken]);

  const releaseLinks = useMemo<ReadyFlowLink[]>(() => {
    if (!release || !vaultUrls) return [];
    return release.links
      .map((link) => ({ ...link, url: vaultUrls[link.id] ?? "" }))
      .filter((link) => Boolean(link.url));
  }, [release, vaultUrls]);

  // 下载源：数据里的原始直链 + 注册表里所有提供该 ISO 目录的镜像站
  const sources = useMemo(
    () =>
      release && mirrorRegistry
        ? buildSources(releaseLinks, locale, mirrorRegistry)
        : [],
    [release, releaseLinks, locale, mirrorRegistry],
  );
  const sourcesLoading = Boolean(release) && !vaultError && !vaultUrls;
  const mirrorFallback: MirrorRegistry = mirrorRegistry ?? { regions: [], sites: [] };

  // 进到下载步骤 / 点“重新测速”时，对每个源发一次 HEAD，按往返时间排最快的那条，结果只放内存不写死
  useEffect(() => {
    const targets = sources.filter((item) => item.kind !== "pansite" && item.status !== "dead");
    if (!targets.length) {
      setMsMap({});
      setProbing(false);
      return;
    }
    let alive = true;
    setProbing(true);
    setMsMap((prev) => {
      const next: Record<string, number | null> = {};
      for (const item of targets) if (item.id in prev) next[item.id] = prev[item.id];
      return next;
    });
    Promise.all(targets.map(probeSource)).then((results) => {
      if (!alive) return;
      const next: Record<string, number | null> = {};
      for (const item of results) next[item.id] = item.ms;
      setMsMap(next);
      setProbing(false);
    });
    return () => {
      alive = false;
    };
  }, [sources, probeTick]);

  const bestId = useMemo(() => {
    let best: { id: string; ms: number } | null = null;
    for (const [id, ms] of Object.entries(msMap)) {
      if (typeof ms !== "number") continue;
      if (!best || ms < best.ms) best = { id, ms };
    }
    return best?.id ?? null;
  }, [msMap]);

  const preferredSource =
    sources.find((item) => item.kind === "mirror" && typeof msMap[item.id] !== "number") ??
    sources.find((item) => item.kind === "mirror") ??
    sources.find((item) => item.kind === "official") ??
    sources[0];
  const activeSource =
    sources.find((item) => item.id === linkId) ??
    sources.find((item) => item.id === bestId) ??
    preferredSource;

  const metaRows: { label: string; value: React.ReactNode }[] = [];
  const activeIsP2P = Boolean(
    activeSource && ["ed2k", "magnet", "torrent"].includes(activeSource.linkType ?? ""),
  );
  const handleActiveDownload = async () => {
    if (!activeSource) return;
    if (activeIsP2P) {
      const ok = await copyText(activeSource.url);
      if (ok) {
        setCopiedLinkId(activeSource.id);
        window.setTimeout(() => {
          setCopiedLinkId((current) => (current === activeSource.id ? null : current));
        }, 1600);
      }
      return;
    }
    openVaultUrl(activeSource.url);
  };
  if (release) {
    metaRows.push(
      { label: dict.flow.step1, value: familyName },
      { label: dict.flow.step2, value: product?.name ?? "" },
      { label: dict.flow.step3, value: versionLabel(locale, release.version) },
    );
    if (!stepAttrs.includes("build") && release.build) {
      metaRows.push({ label: dict.flow.stepBuild, value: release.build });
    }
    for (const attr of stepAttrs) {
      metaRows.push({ label: attrLabel(attr), value: attrDisplay(attr, release[attr]) });
    }
    // 只有官方真的只发 SHA-512（例如 openSUSE Leap）时才把行名改成 SHA-512，
    // 其余没有校验码的条目（Windows 新骨架、待补的 Linux）一律叫 SHA-256，避免显示成“SHA-512 未收录”
    const digest = release.sha256 ?? release.sha512 ?? null;
    const digestLabel = release.sha512 && !release.sha256 ? "SHA-512" : dict.release.sha;
    metaRows.push({
      label: digestLabel,
      value: digest ? (
        <span className="flex min-w-0 items-center justify-end gap-2.5">
          <span
            title={digest}
            className="min-w-0 truncate font-mono text-[1.25rem] leading-8 tracking-tight"
          >
            {digest}
          </span>
          <CopyButton value={digest} compact copiedLabel={dict.release.copied} label={`${dict.release.copySha} ${digestLabel}`} />
        </span>
      ) : release.notes?.includes("微软未公布") ? (
        <span className="text-ink-400">{locale === "cn" ? "微软未公布" : "Not published by Microsoft"}</span>
      ) : (
        <span className="text-amber-600">{dict.release.shaMissing}</span>
      ),
    });
    metaRows.push({ label: locale === "cn" ? "大小" : "Size", value: release.size });
  }

  return (
    <div className="container-flow">
      {/* 1 · 类别 */}
      <Stage index={1} title={dict.flow.step1} state="active">
        {families.map((item) => (
          <button
            key={item.id}
            type="button"
            data-selected={family === item.id}
            onClick={() => {
              setFamily(item.id);
              setSlug(null);
              setToolArch(null);
              setToolVariant(null);
              setVkey(null);
              setPicks({});
              setOsTab("all");
              setTab("all");
              requestScroll();
            }}
            className="option-pill"
          >
            <span className="option-radio" />
            <FamilyIcon family={item.id} className="size-10" />
            <span className="flex-1 font-bold">{item.name}</span>
          </button>
        ))}
      </Stage>

      {/* 2 · 操作系统 */}
      <Stage
        index={2}
        title={
          family === "activation"
            ? locale === "cn"
              ? "选择工具"
              : "Pick a tool"
            : dict.flow.step2
        }
        hint={
          family === "activation"
            ? locale === "cn"
              ? "选择一个激活工具，最新版本会自动同步。"
              : "Choose an activation tool; latest versions sync automatically."
            : undefined
        }
        state={stateOf(1)}
        innerRef={setStageRef("os")}
      >
        {family ? (
          <>
            {osGroups.discontinued.length && osGroups.supported.length ? (
              <div className="flex justify-center pb-2">
                <div className="segment" role="tablist" aria-label={dict.flow.step2}>
                  {(
                    [
                      ["all", locale === "cn" ? "全部" : "All", familyProducts.length],
                      [
                        "supported",
                        family === "activation"
                          ? locale === "cn"
                            ? "维护中"
                            : "Maintained"
                          : dict.flow.supported,
                        osGroups.supported.length,
                      ],
                      [
                        "discontinued",
                        family === "activation"
                          ? locale === "cn"
                            ? "停止维护"
                            : "Discontinued"
                          : dict.flow.discontinued,
                        osGroups.discontinued.length,
                      ],
                    ] as const
                  ).map(([key, label, count]) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={osTab === key}
                      data-active={osTab === key}
                      onClick={() => setOsTab(key)}
                      className="segment-item"
                    >
                      {label}
                      <span className="segment-count">{count}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {osVisible.map((item) => (
              <button
                key={item.slug}
                type="button"
                data-selected={slug === item.slug}
                onClick={() => {
                  setSlug(item.slug);
                  setToolArch(null);
                  setToolVariant(null);
                  setVkey(null);
                  setPicks({});
                  setTab("all");
                  requestScroll();
                }}
                className="option-pill"
              >
                <span className="option-radio" />
                {item.family === "windows" ? (
                  <FamilyIcon family="windows" className="size-10" />
                ) : (
                  <ProductMark slug={item.slug} family={item.family} className="size-10" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{item.name}</span>
                  {family === "activation" && item.tool ? (
                    <span className="mt-0.5 block text-[0.8125rem] font-normal text-ink-400">
                      {isToolRetired(item.tool.status)
                        ? item.tool.statusLabel
                        : [
                            item.tool.statusLabel,
                            item.tool.version && item.tool.version !== "—" ? item.tool.version : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                    </span>
                  ) : null}
                </span>
              </button>
            ))}
          </>
        ) : (
          <PlaceholderRows />
        )}
      </Stage>

      {/* 工具类产品：需要选架构时先单独展示架构步骤，再进入获取工具 */}
      {tool && toolArchRequired ? (
        <Stage
          index={3}
          title={dict.flow.stepArch}
          hint={
            locale === "cn"
              ? "选择需要下载的工具架构。"
              : "Choose the architecture you need."
          }
          state={stateOf(stageKeys.indexOf("toolArch"))}
          innerRef={setStageRef("toolArch")}
        >
          {toolArchs.map((value) => (
            <button
              key={value}
              type="button"
              data-selected={activeToolArch === value}
              onClick={() => {
                setToolArch(value);
                requestScroll();
              }}
              className="option-pill option-pill-stacked"
            >
              <span className="option-radio" />
              <span className="option-main">
                <span className="option-title font-bold">{toolArchLabel(value)}</span>
              </span>
            </button>
          ))}
        </Stage>
      ) : null}

      {/* 工具类产品：选择是否需要内置 Runtime 以及压缩格式 */}
      {tool && toolVariantRequired ? (
        <Stage
          index={toolVariantStepIndex}
          title={locale === "cn" ? "下载类型" : "Download type"}
          hint={
            locale === "cn"
              ? "选择是否内置 Runtime 以及压缩格式。"
              : "Choose whether Runtime is bundled and the archive format."
          }
          state={
            tool && (!toolArchRequired || activeToolArch)
              ? stateOf(stageKeys.indexOf("toolVariant"))
              : "hidden"
          }
          innerRef={setStageRef("toolVariant")}
        >
          {toolVariants.map((item) => (
            <button
              key={item.key}
              type="button"
              data-selected={activeToolVariant?.key === item.key}
              onClick={() => {
                setToolVariant(item.key);
                requestScroll();
              }}
              className="option-pill option-pill-stacked"
            >
              <span className="option-radio" />
              <span className="option-main">
                <span className="option-title font-bold">
                  {toolVariantLabel(locale, item.runtime, item.format)}
                </span>
                <span className="option-sub">
                  {toolVariantNote(locale, item.runtime, item.format)}
                </span>
              </span>
            </button>
          ))}
        </Stage>
      ) : null}

      {/* 工具类产品：跳过版本类型 / 语言选择，直接展示工具下载来源 */}
      {tool ? (
        <Stage
          index={toolDownloadIndex}
          title={locale === "cn" ? "获取工具" : "Get the tool"}
          hint={
            locale === "cn"
              ? "选择来源后点击文件名下载；真实地址只在点击时从加密分片还原。"
              : "Pick a source, then click the filename to download; real URLs are decrypted only when clicked."
          }
          state={
            tool &&
            (!toolArchRequired || activeToolArch) &&
            (!toolVariantRequired || activeToolVariant)
              ? stateOf(stageKeys.indexOf("download"))
              : "hidden"
          }
          innerRef={setStageRef("download")}
          wide
        >
          <div className="download-card tool-detail-card">
            <ToolDownloadCard
              locale={locale}
              vaultToken={tool.vaultToken}
              links={tool.links}
              arch={activeToolArch}
              runtime={activeToolVariant?.runtime ?? null}
              format={activeToolVariant?.format ?? null}
              emptyText={
                tool.status === "source-gone"
                  ? locale === "cn"
                    ? "原发布仓库已无法访问，本站已下架全部下载链接。"
                    : "The original release repository is unreachable; all download links have been removed."
                  : undefined
              }
            />
          </div>
        </Stage>
      ) : null}

      {/* 3 · 版本 */}
      {!isTool ? (
      <Stage
        index={3}
        title={dict.flow.step3}
        state={slug ? "active" : "hidden"}
        innerRef={setStageRef("version")}
      >
        {product ? (
          <>
            {grouped.supported.length && grouped.discontinued.length ? (
              <div className="flex justify-center pb-2">
                <div className="segment" role="tablist" aria-label={dict.flow.step3}>
                  {(
                    [
                      ["all", locale === "cn" ? "全部" : "All", grouped.all.length],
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

            {channelTabs.length > 1 && activeGroups.length > 1 ? (
              <div className="flex flex-wrap justify-center pb-2">
                <div className="segment" role="tablist" aria-label={dict.flow.step3}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={chanKey === null}
                    data-active={chanKey === null}
                    onClick={() => setChan(null)}
                    className="segment-item"
                  >
                    {locale === "cn" ? "全部" : "All"}
                    <span className="segment-count">{activeGroups.length}</span>
                  </button>
                  {channelTabs.map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="tab"
                      aria-selected={chanKey === value}
                      data-active={chanKey === value}
                      onClick={() => setChan(value)}
                      className="segment-item"
                    >
                      {chanLabel(value)}
                      <span className="segment-count">
                        {activeGroups.filter((g) => g.channel === value).length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {visibleGroups.length ? (
              visibleGroups.map((group) => {
                const sub = group.codename || eosLine(locale, group.eol);
                return (
                  <button
                    key={group.key}
                    type="button"
                    data-selected={vkey === group.key}
                    onClick={() => chooseVersion(group)}
                    className="option-pill option-pill-stacked"
                  >
                    <span className="option-radio" />
                    <span className="option-main">
                      <span className="option-title font-bold">
                        {versionLabel(locale, group.version)}
                      </span>
                      {sub ? <span className="option-sub">{sub}</span> : null}
                    </span>
                    {group.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
                  </button>
                );
              })
            ) : (
              <p className="option-pill cursor-default justify-center text-ink-400">{dict.flow.emptyGroup}</p>
            )}
          </>
        ) : (
          <PlaceholderRows count={3} />
        )}
      </Stage>
      ) : null}

      {/* 4..N · 构建 / 版本类型(镜像类型) / 语言 / 架构，步骤顺序由 data/site/flow.json 决定 */}
      {vkey
        ? stepAttrs.map((attr) => {
            const idx = stageKeys.indexOf(attr) + 1;
            const values = attrOptions[attr] ?? [];
            const state = stateOf(stageKeys.indexOf(attr));

            if (attr === "language") {
              return (
                <Stage
                  key={attr}
                  index={idx}
                  title={attrLabel(attr)}
                  state={state}
                  innerRef={setStageRef(attr)}
                >
                  <Dropdown
                    label={attrLabel(attr)}
                    placeholder={locale === "cn" ? "选择语言" : "Select language"}
                    value={picks.language ?? null}
                    options={values.map((item) => ({
                      value: item.value,
                      label: attrDisplay(attr, item.value),
                    }))}
                    onChange={(value) => {
                      setPicks((prev) => ({ ...prev, language: value }));
                      requestScroll();
                    }}
                  />
                </Stage>
              );
            }

            return (
              <Stage
                key={attr}
                index={idx}
                title={attrLabel(attr)}
                state={state}
                innerRef={setStageRef(attr)}
              >
                {values.map((item) => {
                  const note =
                    attr === "build"
                      ? buildDate(locale, selectedGroup?.releaseDate ?? "")
                      : attrNote(attr, item.value);
                  const label = attrDisplay(attr, item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      data-selected={picks[attr] === item.value}
                      onClick={() => {
                        setPicks((prev) => ({ ...prev, [attr]: item.value }));
                        requestScroll();
                      }}
                      className="option-pill option-pill-stacked"
                    >
                      <span className="option-radio" />
                      <span className="option-main">
                        <span className="option-title font-bold">{label}</span>
                        {note ? <span className="option-sub">{note}</span> : null}
                      </span>
                    </button>
                  );
                })}
              </Stage>
            );
          })
        : null}

      {previewAttr ? (
        <Stage index={4} title={attrLabel(previewAttr)} state="peek">
          <PlaceholderRows />
        </Stage>
      ) : null}

      {/* 下载 */}
      <Stage
        index={downloadIndex}
        title={dict.flow.step4}
        hint={dict.flow.hintDownload}
        state={vkey ? stateOf(stageKeys.indexOf("download")) : "hidden"}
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

            <div className="dl-body">
              {vaultError ? (
                <p className="dl-empty">
                  {locale === "cn"
                    ? "下载数据解密失败，请刷新页面重试。"
                    : "Could not decrypt download data. Please refresh and try again."}
                </p>
              ) : sourcesLoading ? (
                <p className="dl-empty">
                  {locale === "cn" ? "正在解密下载源…" : "Decrypting download sources…"}
                </p>
              ) : sources.length ? (
                <>
                  <div className="dl-center">
                    {activeSource && activeSource.status !== "dead" ? (
                      <button
                        type="button"
                        className="dl-btn"
                        onClick={() => void handleActiveDownload()}
                      >
                        {activeIsP2P ? (
                          copiedLinkId === activeSource.id ? (
                            <Check className="size-[1.35rem] shrink-0" strokeWidth={3} />
                          ) : (
                            <Copy className="size-[1.35rem] shrink-0" strokeWidth={2.5} />
                          )
                        ) : (
                          <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                        )}
                        <span className="dl-file">
                          {release.filename ||
                            (activeSource.kind === "index"
                              ? activeSource.providerName
                              : locale === "cn"
                                ? "前往官方下载页"
                                : "Open official download page")}
                        </span>
                        {activeIsP2P ? (
                          <span className="shrink-0 text-[0.8125rem] font-semibold">
                            {copiedLinkId === activeSource.id
                              ? dict.release.copied
                              : locale === "cn"
                                ? "复制链接"
                                : "Copy link"}
                          </span>
                        ) : null}
                      </button>
                    ) : (
                      <span className="dl-btn" data-dead="true">
                        <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                        <span className="dl-file">
                          {release.filename || (locale === "cn" ? "前往官方下载页" : "Open official download page")}
                        </span>
                        <span className="shrink-0 text-[0.8125rem]">{dict.flow.dead}</span>
                      </span>
                    )}
                  </div>

                  {activeSource ? (
                    <div className="dl-src-row">
                      <ServerPicker
                        labels={{
                          prefix: activeSource.kind === "pansite" ? dict.flow.service : dict.flow.server,
                          title: locale === "cn" ? "切换下载来源" : "Switch download source",
                          fastest: locale === "cn" ? "最快" : "Fastest",
                          mirror: locale === "cn" ? "镜像" : "Mirror",
                          official: locale === "cn" ? "官方" : "Official",
                          drive: locale === "cn" ? "网盘" : "Drive",
                          p2p: locale === "cn" ? "ED2K / BT" : "ED2K / BT",
                          index: locale === "cn" ? "原版索引" : "Index",
                          all: locale === "cn" ? "全部镜像共 {n} 个" : "All {n} mirrors",
                          more: locale === "cn" ? "重新测速" : "Re-measure",
                          measuring: locale === "cn" ? "测速中…" : "Measuring…",
                          timeout: locale === "cn" ? "超时" : "Timeout",
                          search: locale === "cn" ? "搜索镜像站或域名" : "Search mirrors",
                          foot:
                            locale === "cn"
                              ? "延迟是本机对各站发 HEAD 的往返实测，每次进入下载步骤都会重测，没有写死。"
                              : "Latency is measured live from this device with HEAD requests, re-run on every download step.",
                        }}
                        registry={mirrorFallback}
                        sources={sources}
                        activeId={activeSource.id}
                        bestId={bestId}
                        msMap={msMap}
                        probing={probing}
                        onPick={(id) => setLinkId(id)}
                        onReprobe={() => setProbeTick((v) => v + 1)}
                      />
                      {activeSource.kind === "pansite" && activeSource.requiresSignin ? (
                        <span className="text-amber-600">· {dict.flow.signin}</span>
                      ) : null}
                      {activeSource.accessCode ? (
                        <span className="dl-src-note">· {dict.flow.accessCode(activeSource.accessCode)}</span>
                      ) : null}
                      {activeSource.homepage ? (
                        <a
                          href={activeSource.homepage}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-amethyst-600 hover:underline"
                        >
                          {locale === "cn" ? "来源官网" : "Source site"}
                          <ExternalLink className="size-3" />
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="dl-empty">{dict.status.noLinks}</p>
              )}
            </div>
          </div>
        ) : (
          <PlaceholderRows />
        )}
      </Stage>

      <div className="mt-20 flex flex-wrap justify-center gap-3">
        {tool ? (
          <button
            type="button"
            onClick={() => {
              setSlug(null);
              setToolArch(null);
              setToolVariant(null);
              setVkey(null);
              setPicks({});
              requestScroll();
            }}
            className="btn-outline"
          >
            <Shuffle className="size-4" />
            {locale === "cn" ? "更换工具" : "Change tool"}
          </button>
        ) : null}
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
    </div>
  );
}
