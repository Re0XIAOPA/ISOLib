"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download, RotateCcw, Shuffle } from "lucide-react";
import { CopyButton } from "./copy-button";
import { FamilyIcon } from "./family-icon";
import { ProductMark } from "./product-icon";
import flowConfigRaw from "@/data/site/flow.json";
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
          <span className="h-[0.9rem] w-28 rounded-full bg-[#eeeaff] md:w-36" />
        </div>
      ))}
    </>
  );
}

/** 浏览器语言只用来给语言下拉挑默认值，用户随时可以改 */
function detectLanguage(values: string[]): string | null {
  if (typeof navigator === "undefined") return null;
  const browser = navigator.language.toLowerCase();
  const wanted = browser.startsWith("zh") ? "zh-cn" : browser.startsWith("en") ? "en-us" : browser;
  return (
    values.find((value) => value.toLowerCase() === wanted) ??
    values.find((value) => value.toLowerCase().startsWith(wanted.slice(0, 2))) ??
    null
  );
}

/** 版本副标题：os.click 那种 “EoS in 1 year (Mar 14, 2028)”；没有 eol 就不显示 */
function eosLine(locale: Locale, eol: string | null): string {
  if (!eol) return "";
  const end = new Date(`${eol}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) return "";
  const months = Math.round((end.getTime() - Date.now()) / (30.44 * 864e5));
  const dateText = new Intl.DateTimeFormat(locale === "cn" ? "zh-CN" : "en-US", {
    year: "numeric",
    month: locale === "cn" ? "numeric" : "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(end);
  if (months <= 0) {
    return locale === "cn" ? `已停止支持（${dateText}）` : `EoS reached (${dateText})`;
  }
  const years = Math.round(months / 12);
  const span =
    years >= 1
      ? locale === "cn"
        ? `${years} 年`
        : `${years} year${years > 1 ? "s" : ""}`
      : locale === "cn"
        ? `${months} 个月`
        : `${months} months`;
  return locale === "cn" ? `还剩 ${span} · ${eol}` : `EoS in ${span} (${dateText})`;
}

/** 系统列表按名称 A-Z 排（Linux 发行版用它，Windows 保持运营顺序） */
function sortByName<T extends { name: string }>(list: T[], locale: Locale): T[] {
  return list
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, locale === "cn" ? "zh-Hans-CN" : "en", { numeric: true }));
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

/** 国内镜像站大多是同构目录：把上游路径原样套到镜像域名上就能直连 */
const MIRRORS: { id: string; cn: string; en: string; host: string; paths?: string[] }[] = [
  { id: "ustc", cn: "中科大镜像站", en: "USTC mirror", host: "mirrors.ustc.edu.cn" },
  { id: "aliyun", cn: "阿里云镜像站", en: "Aliyun mirror", host: "mirrors.aliyun.com" },
  { id: "huawei", cn: "华为云镜像站", en: "Huawei Cloud mirror", host: "mirrors.huaweicloud.com" },
  {
    id: "tencent",
    cn: "腾讯云镜像站",
    en: "Tencent Cloud mirror",
    host: "mirrors.cloud.tencent.com",
    // 腾讯云没有 Ubuntu 的 ISO 目录，别给出死链
    paths: ["/debian-cd/", "/fedora/", "/rocky/", "/almalinux/", "/archlinux/"],
  },
  { id: "nju", cn: "南大镜像站", en: "NJU mirror", host: "mirror.nju.edu.cn" },
  { id: "sjtu", cn: "上交镜像站", en: "SJTU mirror", host: "mirror.sjtu.edu.cn" },
];

/** 用清华那条直链的路径给每个发行版补出其它镜像站的入口 */
function expandMirrors(links: FlowLink[], locale: Locale): FlowLink[] {
  const template = links.find((link) => link.provider === "tuna" && /^https?:/i.test(link.url));
  if (!template) return links;
  let pathname = "";
  try {
    pathname = new URL(template.url).pathname;
  } catch {
    return links;
  }
  if (!pathname) return links;

  const have = new Set(links.map((link) => link.provider));
  const extra: FlowLink[] = [];
  for (const mirror of MIRRORS) {
    if (have.has(mirror.id)) continue;
    if (mirror.paths && !mirror.paths.some((pre) => pathname.startsWith(pre))) continue;
    extra.push({
      ...template,
      id: `${template.id}-${mirror.id}`,
      provider: mirror.id,
      providerName: locale === "cn" ? mirror.cn : mirror.en,
      kind: "mirror",
      url: `https://${mirror.host}${pathname}`,
      accessCode: null,
      status: "unchecked",
      requiresSignin: false,
      note: "",
    });
  }
  return [...links, ...extra];
}

/** 拿 HEAD 请求测一下各下载源的往返时间，用来自动挑当前网络最快的那个 */
async function probeLink(link: FlowLink): Promise<{ id: string; ms: number | null }> {
  if (typeof window === "undefined" || !/^https?:/i.test(link.url)) return { id: link.id, ms: null };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  const start = performance.now();
  try {
    await fetch(link.url, {
      method: "HEAD",
      mode: "no-cors",
      cache: "no-store",
      redirect: "follow",
      signal: ctrl.signal,
    });
    return { id: link.id, ms: Math.round(performance.now() - start) };
  } catch {
    return { id: link.id, ms: null };
  } finally {
    clearTimeout(timer);
  }
}

/** 下载服务器：写在 “Server：” 后面的一小段可点文字，点开才出面板，不占一块版面 */
function ServerPicker({
  labels,
  links,
  activeId,
  bestId,
  fastest,
  onPick,
}: {
  labels: { prefix: string; title: string; fastest: string; mirror: string; official: string; drive: string };
  links: FlowLink[];
  activeId: string;
  bestId: string | null;
  fastest: number | null;
  onPick: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const active = links.find((link) => link.id === activeId) ?? links[0];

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

  const kindText = (link: FlowLink) =>
    link.kind === "pansite" ? labels.drive : link.kind === "mirror" ? labels.mirror : labels.official;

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
        <span className="dl-src-host">{active?.kind === "pansite" ? active.providerName : urlHost(active?.url ?? "")}</span>
        {activeId === bestId && fastest !== null ? <span className="dl-src-flag">{labels.fastest}</span> : null}
        <ChevronDown className={open ? "dl-src-caret is-open" : "dl-src-caret"} />
      </button>

      {open ? (
        <div className="dl-src-panel" role="listbox">
          <p className="dl-src-panel-head">{labels.title}</p>
          {links.map((link) => (
            <button
              key={link.id}
              type="button"
              role="option"
              aria-selected={link.id === activeId}
              data-active={link.id === activeId}
              className="dl-src-opt"
              onClick={() => {
                onPick(link.id);
                setOpen(false);
              }}
            >
              <span className="min-w-0 flex-1 truncate text-left">
                {link.kind === "pansite" ? link.providerName : urlHost(link.url)}
              </span>
              {link.id === bestId ? <span className="dl-src-opt-tag is-best">{labels.fastest}</span> : null}
              <span className="dl-src-opt-tag">{kindText(link)}</span>
            </button>
          ))}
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
          <p className="dropdown-head">{placeholder}</p>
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
  const [osTab, setOsTab] = useState<"supported" | "discontinued">("supported");
  const [linkId, setLinkId] = useState<string | null>(null);
  const [bestLink, setBestLink] = useState<{ id: string; ms: number } | null>(null);

  const stageRefs = useRef<Record<string, HTMLElement | null>>({});
  const lastScroll = useRef(-1);
  const setStageRef = useCallback(
    (key: string) => (node: HTMLElement | null) => {
      stageRefs.current[key] = node;
    },
    [],
  );

  const familyName = families.find((item) => item.id === family)?.name ?? "";
  const familyProducts = (family ? products.filter((p) => p.family === family) : []).sort(
    (a, b) => (family === "linux" ? a.name.localeCompare(b.name, "en") : 0),
  );
  const osGroups = {
    supported: familyProducts.filter((p) =>
      p.releases.some((r) => r.supportStatus === "supported"),
    ),
    discontinued: familyProducts.filter(
      (p) => !p.releases.some((r) => r.supportStatus === "supported"),
    ),
  };
  const osVisible = family === "linux" ? sortByName(osGroups[osTab], locale) : osGroups[osTab];
  const product = slug ? products.find((p) => p.slug === slug) : undefined;
  const allGroups = useMemo(() => (product ? groupVersions(product.releases) : []), [product]);
  const selectedGroup = vkey ? allGroups.find((g) => g.key === vkey) : undefined;

  const grouped = {
    supported: allGroups.filter((g) => g.supportStatus === "supported"),
    discontinued: allGroups.filter((g) => g.supportStatus === "discontinued"),
  };
  const activeGroups = product ? grouped[tab] : [];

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
    return custom ? custom[locale] : value;
  };

  const attrNote = (attr: AttrKey, value: string) => {
    if (attr !== "edition") return "";
    const note = flowConfig.editionNotes?.[value];
    return note ? note[locale] : "";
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

  // 选了类别或系统、但还没选版本时，下一步先露出“版本类型”的占位，不要直接露出下载
  const previewAttr: AttrKey | null = family && slug && !vkey ? "edition" : null;

  // 选完最后一步也要滚到下载：currentIdx 为 -1（全都选完）时目标就是最后一段
  useEffect(() => {
    const target = currentIdx === -1 ? stageKeys.length - 1 : currentIdx;
    if (target <= 0 || lastScroll.current === target) return;
    lastScroll.current = target;
    const key = stageKeys[target];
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
      setPicks(target ? pickLanguage(target) : {});
      setTab(target?.supportStatus ?? "supported");
    };
    window.addEventListener("isolib:pick", onPick);
    return () => window.removeEventListener("isolib:pick", onPick);
  }, [products]);

  /** 语言跟着浏览器语言先选好，用户仍可在下拉里改；也不再打“推荐”角标 */
  function pickLanguage(group: VersionGroup): Picks {
    const values = Array.from(new Set(group.releases.map((item) => item.language))).filter(Boolean);
    const auto = values.length > 1 ? detectLanguage(values) : values[0];
    return auto ? { language: auto } : {};
  }

  function restart() {
    setFamily(null);
    setSlug(null);
    setVkey(null);
    setPicks({});
    setTab("supported");
    setOsTab("supported");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function chooseVersion(group: VersionGroup) {
    setVkey(group.key);
    setTab(group.supportStatus);
    setPicks(pickLanguage(group));
  }

  // 下载源：优先国内镜像站，其次是官方直链；用户可以在下载卡里手动切换
  const links = useMemo(() => expandMirrors(release?.links ?? [], locale), [release, locale]);
  const preferredLink =
    links.find((link) => link.kind === "mirror") ??
    links.find((link) => link.kind === "official") ??
    links[0];
  const activeLink =
    links.find((link) => link.id === linkId) ??
    links.find((link) => link.id === bestLink?.id) ??
    preferredLink;

  // 进到下载这步时对每个直链发一个 HEAD，谁快用谁；网盘页面不测
  useEffect(() => {
    const targets = (release?.links ?? []).filter(
      (link) => link.kind !== "pansite" && link.status !== "dead",
    );
    if (targets.length < 2) {
      setBestLink(null);
      return;
    }
    let alive = true;
    Promise.all(targets.map(probeLink)).then((results) => {
      if (!alive) return;
      const ok = results
        .filter((item): item is { id: string; ms: number } => item.ms !== null)
        .sort((a, b) => a.ms - b.ms)[0];
      setBestLink(ok ?? null);
    });
    return () => {
      alive = false;
    };
  }, [release]);

  const metaRows: { label: string; value: React.ReactNode }[] = [];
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
      <Stage index={1} title={dict.flow.step1} state="active">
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
          </button>
        ))}
      </Stage>

      {/* 2 · 操作系统 */}
      <Stage
        index={2}
        title={dict.flow.step2}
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
                      ["supported", dict.flow.supported, osGroups.supported.length],
                      ["discontinued", dict.flow.discontinued, osGroups.discontinued.length],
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
                  setVkey(null);
                  setPicks({});
                  setTab("supported");
                }}
                className="option-pill"
              >
                <span className="option-radio" />
                {item.family === "windows" ? (
                  <FamilyIcon family="windows" className="size-10" />
                ) : (
                  <ProductMark slug={item.slug} family={item.family} className="size-10" />
                )}
                <span className="min-w-0 flex-1 font-bold">{item.name}</span>
              </button>
            ))}
          </>
        ) : (
          <PlaceholderRows count={2} />
        )}
      </Stage>

      {/* 3 · 版本 */}
      <Stage
        index={3}
        title={dict.flow.step3}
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
                    <span className="flex items-center gap-3">
                      <span className="min-w-0 flex-1 font-bold">
                        {versionLabel(locale, group.version)}
                      </span>
                      {group.latest ? <span className="badge-latest">{dict.flow.latest}</span> : null}
                    </span>
                    <span className="mt-1.5 block text-[0.9375rem] leading-6 text-ink-400">
                      {eosLine(locale, group.eol)}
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
                    onChange={(value) => setPicks((prev) => ({ ...prev, language: value }))}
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
                      onClick={() => setPicks((prev) => ({ ...prev, [attr]: item.value }))}
                      className="option-pill items-start"
                    >
                      <span className="option-radio mt-1.5" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-bold">{label}</span>
                        {note ? (
                          <span className="mt-1.5 block text-[0.9375rem] leading-6 text-ink-400">
                            {note}
                          </span>
                        ) : null}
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
          <PlaceholderRows count={2} />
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
              {links.length ? (
                <>
                  <div className="dl-center">
                    {activeLink && activeLink.status !== "dead" ? (
                      <a
                        href={activeLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dl-btn"
                      >
                        <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                        <span className="dl-file">{release.filename}</span>
                      </a>
                    ) : (
                      <span className="dl-btn" data-dead="true">
                        <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                        <span className="dl-file">{release.filename}</span>
                        <span className="shrink-0 text-[0.8125rem]">{dict.flow.dead}</span>
                      </span>
                    )}
                  </div>

                  {activeLink ? (
                    <div className="dl-src-row">
                      <ServerPicker
                        labels={{
                          prefix: activeLink.kind === "pansite" ? dict.flow.service : dict.flow.server,
                          title: locale === "cn" ? "切换下载服务器" : "Switch download server",
                          fastest: locale === "cn" ? "最快" : "Fastest",
                          mirror: locale === "cn" ? "镜像" : "Mirror",
                          official: locale === "cn" ? "官方" : "Official",
                          drive: locale === "cn" ? "网盘" : "Drive",
                        }}
                        links={links}
                        activeId={activeLink.id}
                        bestId={bestLink?.id ?? null}
                        fastest={bestLink?.ms ?? null}
                        onPick={(id) => setLinkId(id)}
                      />
                      {activeLink.kind === "pansite" && activeLink.requiresSignin ? (
                        <span className="text-amber-600">· {dict.flow.signin}</span>
                      ) : null}
                      {activeLink.accessCode ? (
                        <span className="dl-src-note">· {dict.flow.accessCode(activeLink.accessCode)}</span>
                      ) : null}
                      {activeLink.status === "unchecked" ? (
                        <span className={cn("dl-src-note", statusTone.unchecked)}>
                          · {statusNames[locale].unchecked}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : (
                <p className="option-pill cursor-default justify-center text-ink-400">
                  {dict.flow.dead}
                </p>
              )}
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
