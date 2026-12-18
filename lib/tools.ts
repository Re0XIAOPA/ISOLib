import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { Locale } from "./i18n";
import type { ToolLink, ToolPublicData, ToolPublicLink, ToolRecord } from "./types";
import { vaultTokenForRelease } from "./vault-token";

/**
 * 工具类条目（激活工具 / Office Tool Plus）读取与脱敏。
 * data/site/tools.json 里的真实下载 URL 只会由构建脚本写入 public/vault 加密分片，
 * 传给客户端组件的 getToolPublicData() 永远不包含 url 字段。
 */

const TOOLS_FILE = path.join(process.cwd(), "data", "site", "tools.json");

type ToolsFile = {
  updated_at?: string;
  tools?: ToolRecord[];
};

const payload = JSON.parse(readFileSync(TOOLS_FILE, "utf8")) as ToolsFile;

export const toolsUpdatedAt = payload.updated_at ?? "";
export const toolRecords: ToolRecord[] = (payload.tools ?? [])
  .slice()
  .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

let toolsCache: { mtimeMs: number; tools: ToolRecord[] } | null = null;

/** dev 模式下 data/site/tools.json 不在 webpack 依赖图里，按 mtime 重新读取，避免旧数据一直缓存 */
function loadToolRecords(): ToolRecord[] {
  try {
    const mtimeMs = statSync(TOOLS_FILE).mtimeMs;
    if (!toolsCache || toolsCache.mtimeMs !== mtimeMs) {
      const data = JSON.parse(readFileSync(TOOLS_FILE, "utf8")) as ToolsFile;
      toolsCache = { mtimeMs, tools: data.tools ?? [] };
    }
    return toolsCache.tools;
  } catch {
    return payload.tools ?? [];
  }
}

export function getTool(slug: string): ToolRecord | undefined {
  return loadToolRecords().find((tool) => tool.slug === slug);
}

export function getToolsByFamily(family: string): ToolRecord[] {
  return loadToolRecords()
    .filter((tool) => tool.family === family)
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
}

export function getToolRawLinks(slug: string): ToolLink[] {
  return getTool(slug)?.links ?? [];
}

/** 与 release 分片共用同一套 AES-GCM 分片格式；token 由工具 slug + 全部 URL 派生 */
export function getToolVaultToken(slug: string): string {
  const links = getToolRawLinks(slug);
  return vaultTokenForRelease(`tool-${slug}`, links.map((link) => link.url));
}

export function formatToolSize(bytes?: number | null): string | undefined {
  if (!bytes || bytes <= 0) return undefined;
  const mb = bytes / 1024 ** 2;
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb >= 100) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1).replace(/\.0$/, "")} MB`;
}

export function toolDisplayName(tool: ToolRecord, locale: Locale): string {
  return locale === "en" ? tool.name_en?.trim() || tool.name : tool.name;
}

export function toolLicense(tool: ToolRecord, locale: Locale): string {
  return locale === "en" ? tool.license_en?.trim() || tool.license || "" : tool.license || "";
}

export function getToolPublicLinks(tool: ToolRecord, locale: Locale): ToolPublicLink[] {
  return tool.links.map((link) => ({
    id: link.id,
    name: locale === "en" ? link.name_en?.trim() || link.name : link.name,
    filename: link.filename,
    size: formatToolSize(link.size_bytes),
    arch: link.arch ?? null,
    runtime: link.runtime ?? null,
    format: link.format ?? null,
    kind: link.kind ?? "official",
    homepage: link.homepage ?? null,
    note: locale === "en" ? link.note_en?.trim() || link.note || null : link.note ?? null,
  }));
}

export function getToolPublicData(tool: ToolRecord, locale: Locale): ToolPublicData {
  const statusLabel = tool.status_label?.[locale] ?? tool.status_label?.cn ?? tool.status;
  // 已停止维护的工具没有真实版本号时，数据里可能用状态文字占位；不要把状态当成版本展示
  const rawVersion = tool.version && tool.version !== "—" ? tool.version : "";
  const isStatusPlaceholder =
    rawVersion === statusLabel ||
    rawVersion === tool.status_label?.cn ||
    rawVersion === tool.status_label?.en;
  const version = rawVersion && !isStatusPlaceholder ? rawVersion : "";
  return {
    slug: tool.slug,
    status: tool.status,
    statusLabel,
    version: version || "—",
    tag: tool.tag ?? null,
    publishedAt: tool.published_at ?? null,
    license: toolLicense(tool, locale) || undefined,
    homepage: tool.homepage || "",
    repoUrl: tool.repo_url ?? null,
    releaseUrl: tool.release_url ?? null,
    downloadPage: tool.download_page ?? null,
    vaultToken: getToolVaultToken(tool.slug),
    links: getToolPublicLinks(tool, locale),
    steps: tool.steps?.[locale]?.length ? tool.steps[locale] : tool.steps?.cn ?? [],
    notes: locale === "en" ? tool.notes?.en ?? tool.notes?.cn ?? null : tool.notes?.cn ?? tool.notes?.en ?? null,
    hasLinks: tool.links.length > 0,
  };
}