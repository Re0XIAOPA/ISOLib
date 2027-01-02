export type Family = "windows" | "linux" | "office" | "activation";

export type SupportStatus = "supported" | "discontinued";
export type Channel = "GAC" | "LTSC" | "LTS" | "Interim" | "Stable" | "Oldstable" | "Rolling";
export type LinkStatus = "active" | "dead" | "unchecked";
export type LinkType = "share" | "direct" | "magnet" | "ed2k" | "torrent";
export type ProviderKind = "pansite" | "mirror" | "official" | "p2p";

export interface Product {
  slug: string;
  name: string;
  short_name: string;
  family: Family;
  vendor: string;
  tagline: string;
  description: string;
  official_url: string;
  /** 卡片主色，形如 #4f7cff */
  accent: string;
  /** 版本策略说明，例如 "半年频道 + 长期服务频道" */
  cadence: string;
  tags: string[];
  featured?: boolean;
  /** 卡片上的单字母标记 */
  mark: string;
  /** 普通系统镜像不填；工具类入口（激活工具、Office Tool Plus）标记为 tool */
  kind?: "image" | "tool";
}

/** source-gone：官方 GitHub 仓库整体 404，链接已下架，只剩历史版本信息（仓库恢复后自动同步回来） */
export type ToolStatus = "active" | "low-frequency" | "discontinued" | "source-gone";
export type ToolRuntime = "with-runtime" | "no-runtime";
export type ToolArchiveFormat = "zip" | "7z";

export interface ToolLink {
  id: string;
  name: string;
  name_en?: string;
  filename: string;
  size_bytes?: number;
  arch?: string | null;
  runtime?: ToolRuntime | null;
  format?: ToolArchiveFormat | null;
  kind?: "github" | "official" | "mirror" | "archive";
  homepage?: string | null;
  url: string;
  note?: string | null;
  note_en?: string | null;
}

export interface ToolRecord {
  slug: string;
  family: "activation" | "office";
  order?: number;
  name: string;
  name_en?: string;
  short_name?: string;
  mark: string;
  vendor: string;
  vendor_en?: string;
  accent: string;
  tagline: string;
  tagline_en?: string;
  description: string;
  description_en?: string;
  status: ToolStatus;
  status_label: { cn: string; en: string };
  license?: string;
  license_en?: string;
  repo?: string | null;
  repo_url?: string | null;
  homepage: string;
  release_url?: string | null;
  download_page?: string | null;
  version: string;
  tag?: string | null;
  published_at?: string | null;
  fetched_at?: string | null;
  /** status 为 source-gone 时记录发现仓库消失的日期（YYYY-MM-DD），恢复后清空 */
  source_gone_since?: string | null;
  auto_update?: boolean;
  update_kind?: string;
  links: ToolLink[];
  steps: { cn: string[]; en: string[] };
  notes?: { cn: string; en: string } | null;
  tags?: string[];
  tags_en?: string[];
}

/** 可安全传给客户端组件的工具下载链接：只含展示信息与官网地址，不含真实下载 URL */
export interface ToolPublicLink {
  id: string;
  name: string;
  filename: string;
  size?: string;
  arch?: string | null;
  runtime?: ToolRuntime | null;
  format?: ToolArchiveFormat | null;
  kind?: "github" | "official" | "mirror" | "archive";
  homepage?: string | null;
  note?: string | null;
}

export interface ToolPublicData {
  slug: string;
  status: ToolStatus;
  statusLabel: string;
  version: string;
  tag?: string | null;
  publishedAt?: string | null;
  license?: string;
  homepage: string;
  repoUrl?: string | null;
  releaseUrl?: string | null;
  downloadPage?: string | null;
  vaultToken: string;
  links: ToolPublicLink[];
  steps: string[];
  notes?: string | null;
  hasLinks: boolean;
}

export interface Release {
  id: string;
  product_slug: string;
  version: string;
  build: string;
  channel: Channel;
  /** 发行版代号（Noble Numbat 之类），没有就不显示 */
  codename?: string | null;
  edition: string;
  language: string;
  language_name: string;
  arch: string;
  filename: string;
  /** 参考体积（字节），前端以格式化字节数展示 */
  size_bytes: number;
  /** 官方公布的 SHA-256；为空时优先使用 SHA-512 */
  sha256: string | null;
  /** 官方只发布 SHA-512 的镜像（如 openSUSE） */
  sha512?: string | null;
  sha1: string | null;
  release_date: string;
  /** 支持终止日期 */
  eol: string | null;
  support_status: SupportStatus;
  latest?: boolean;
  official_url: string;
  notes?: string;
  links: Link[];
}

export interface Link {
  id: string;
  release_id: string;
  provider: string;
  url: string;
  access_code: string | null;
  link_type: LinkType;
  status: LinkStatus;
  last_checked_at: string | null;
  requires_signin: boolean;
  /** 云端测速参考：fast / medium / slow */
  speed?: "fast" | "medium" | "slow";
  note?: string;
}

export interface Provider {
  id: string;
  name: string;
  short: string;
  color: string;
  kind: ProviderKind;
  requires_signin: boolean;
  homepage: string;
  note: string;
}

export interface FamilyMeta {
  id: Family;
  name: string;
  zh: string;
  desc: string;
  gradient: string;
}

export interface SearchEntry {
  id: string;
  type: "release" | "product";
  title: string;
  subtitle: string;
  href: string;
  family: Family;
  keywords: string;
  meta: string;
  badge?: string;
}

export interface DatasetMeta {
  site_name: string;
  site_url: string;
  updated_at: string;
  notice: string;
}

export interface ProductEn {
  name?: string;
  tagline: string;
  description: string;
  cadence: string;
  vendor?: string;
}

export interface FaqItem {
  id: string;
  q: { cn: string; en: string };
  a: { cn: string; en: string };
}

export interface ChangelogEntry {
  date: string;
  items: { type: "added" | "updated" | "fixed" | "removed"; text: { cn: string; en: string } }[];
}
