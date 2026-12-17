export type Family = "windows" | "linux" | "office";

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
