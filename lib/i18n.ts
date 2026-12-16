import type { Family } from "./types";
import cnCommon from "@/locales/cn/common.json";
import cnHome from "@/locales/cn/home.json";
import cnRelease from "@/locales/cn/release.json";
import cnStatus from "@/locales/cn/status.json";
import cnAbout from "@/locales/cn/about.json";
import cnPages from "@/locales/cn/pages.json";
import cnNames from "@/locales/cn/names.json";
import enCommon from "@/locales/en/common.json";
import enHome from "@/locales/en/home.json";
import enRelease from "@/locales/en/release.json";
import enStatus from "@/locales/en/status.json";
import enAbout from "@/locales/en/about.json";
import enPages from "@/locales/en/pages.json";
import enNames from "@/locales/en/names.json";

export const LOCALES = ["cn", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "cn";

export function isLocale(value: string | undefined): value is Locale {
  return value === "cn" || value === "en";
}

/** `localeHref("en", "windows/ubuntu")` → `/en/windows/ubuntu`（无尾斜杠） */
export function localeHref(locale: Locale, path = ""): string {
  const clean = path.replace(/^\/+|\/+$/g, "");
  // 中文首页直接落在根路径 /，不再经过 /cn
  if (!clean) return locale === "cn" ? "/" : "/en";
  return `/${locale}/${clean}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "cn" ? "en" : "cn";
}

export const htmlLang: Record<Locale, string> = { cn: "zh-CN", en: "en" };
export const openGraphLocale: Record<Locale, string> = { cn: "zh_CN", en: "en_US" };

/** 把 JSON 里的 `{n}` 占位符替换为实际值 */
function fill(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

/**
 * 语言配置存放在 `locales/<locale>/*.json`，这里只把带占位符的模板包装成函数，
 * 调用方拿到的 dict 结构与之前保持一致。
 */
function buildDict(
  common: typeof cnCommon,
  home: typeof cnHome,
  release: typeof cnRelease,
  status: typeof cnStatus,
  about: typeof cnAbout,
  pages: typeof cnPages,
) {
  return {
    ...common,
    footer: {
      ...common.footer,
      count: (n: number) => fill(common.footer.count, { n }),
    },
    hero: {
      ...home.hero,
      count: (n: number) => fill(home.hero.count, { n }),
    },
    flow: {
      ...home.flow,
      hint2: (n: number) => fill(home.flow.hint2, { n }),
      hint3: (n: number) => fill(home.flow.hint3, { n }),
      productsCount: (n: number) => fill(home.flow.productsCount, { n }),
      variantCount: (n: number) => fill(home.flow.variantCount, { n }),
      hintAttr: (n: number) => fill(home.flow.hintAttr, { n }),
      accessCode: (code: string) => fill(home.flow.accessCode, { code }),
    },
    browse: home.browse,
    release: {
      ...release.release,
      freeSources: (n: number) => fill(release.release.freeSources, { n }),
      memberSources: (n: number) => fill(release.release.memberSources, { n }),
      otherVersions: (name: string) => fill(release.release.otherVersions, { name }),
      usable: (n: number) => fill(release.release.usable, { n }),
    },
    product: {
      ...release.product,
      supportedGroup: (n: number) => fill(release.product.supportedGroup, { n }),
      stoppedGroup: (n: number) => fill(release.product.stoppedGroup, { n }),
      otherProducts: (name: string) => fill(release.product.otherProducts, { name }),
      count: (n: number) => fill(release.product.count, { n }),
    },
    status: {
      ...status.status,
      lead: (active: number, unchecked: number, dead: number) =>
        fill(status.status.lead, { active, unchecked, dead }),
      checked: (date: string) => fill(status.status.checked, { date }),
      deadTitle: (n: number) => fill(status.status.deadTitle, { n }),
    },
    about: {
      ...about.about,
      lead: (releases: number, links: number, products: number) =>
        fill(about.about.lead, { releases, links, products }),
      lead2: (date: string) => fill(about.about.lead2, { date }),
    },
    ...pages,
  };
}

const cn = buildDict(cnCommon, cnHome, cnRelease, cnStatus, cnAbout, cnPages);
type Dict = ReturnType<typeof buildDict>;
const en: Dict = buildDict(enCommon, enHome, enRelease, enStatus, enAbout, enPages);

export const dict: Record<Locale, Dict> = { cn, en };

export function t(locale: Locale): Dict {
  return dict[locale];
}

export const familyText: Record<Locale, Record<Family, { label: string; zh: string; desc: string }>> = {
  cn: cnNames.familyText,
  en: enNames.familyText,
};

export const providerNames: Record<Locale, Record<string, string>> = {
  cn: cnNames.providerNames,
  en: enNames.providerNames,
};

export const statusNames: Record<Locale, Record<string, string>> = {
  cn: cnNames.statusNames,
  en: enNames.statusNames,
};

/** 语言代码 → 当前界面语言下的写法，避免英文站出现「简体中文」这类中文串 */
export const languageNames: Record<Locale, Record<string, string>> = {
  cn: cnNames.languageNames,
  en: enNames.languageNames,
};

export function languageLabel(locale: Locale, code: string, fallback?: string): string {
  const byName = fallback ? languageNames[locale][fallback] : undefined;
  return byName ?? languageNames[locale][code] ?? fallback ?? code;
}

function pairNames(
  cnMap: Record<string, string>,
  enMap: Record<string, string>,
): Record<string, Record<Locale, string>> {
  const out: Record<string, Record<Locale, string>> = {};
  for (const key of Object.keys(cnMap)) {
    out[key] = { cn: cnMap[key], en: enMap[key] ?? key };
  }
  return out;
}

/** 镜像类型名称按界面语言改写；选项值仍保持原始值 */
const editionNames = pairNames(cnNames.editionNames, enNames.editionNames);

/** 少数非数字版本名需要按界面语言改写 */
const versionNames = pairNames(cnNames.versionNames, enNames.versionNames);

/** 版本筛选里的发布通道名称按界面语言改写 */
const channelNames = pairNames(cnNames.channelNames, enNames.channelNames);

export function channelLabel(locale: Locale, channel: string): string {
  return channelNames[channel]?.[locale] ?? channel;
}

export function versionLabel(locale: Locale, version: string): string {
  return versionNames[version]?.[locale] ?? version;
}

export function editionLabel(locale: Locale, edition: string): string {
  return editionNames[edition]?.[locale] ?? edition;
}