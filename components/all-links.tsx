"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, Copy, Download, ExternalLink, FileText, KeyRound, TriangleAlert } from "lucide-react";
import { cn, copyText } from "@/lib/utils";
import { editionLabel, t, type Locale } from "@/lib/i18n";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import { ProductMark } from "./product-icon";
import { StatusBadge, type BadgeTone } from "./status-badge";

export type AllLink = {
  id: string;
  provider: string;
  providerName: string;
  /** 工具下载链接可直接显示文件名 / 网盘与提取码 */
  label?: string;
  homepage?: string | null;
  isP2P?: boolean;
  isIndex?: boolean;
  status: "active" | "unchecked" | "dead";
  linkType?: string;
  accessCode?: string | null;
  signin: boolean;
};

export type AllRelease = {
  id: string;
  /** 工具类条目没有镜像校验码，展示工具元信息 */
  kind?: "release" | "tool";
  title: string;
  version: string;
  build: string;
  edition: string;
  arch: string;
  language: string;
  filename: string;
  date: string;
  size: string;
  sha: string | null;
  shaLabel: string;
  href: string;
  vaultToken: string;
  links: AllLink[];
  tags?: AllTag[];
  details?: { label: string; value: string }[];
};

export type AllTag = {
  label: string;
  tone?: BadgeTone;
  dot?: boolean;
};

export type AllProduct = {
  slug: string;
  name: string;
  family: string;
  releases: AllRelease[];
};

export function AllLinks({ locale, groups }: { locale: Locale; groups: AllProduct[] }) {
  const dict = t(locale);
  const [selected, setSelected] = useState<string>("README");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [vaults, setVaults] = useState<Record<string, Record<string, string>>>({});
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const visible = selected === "README" ? [] : groups.filter((group) => group.slug === selected);

  const ensureVault = async (release: AllRelease) => {
    // 未登记任何下载链接的条目没有加密分片，不去请求，避免出现「解密失败」的误报
    if (!release.links.length) return null;
    if (vaults[release.id]) return vaults[release.id];
    try {
      const map = await loadReleaseVault(release.vaultToken);
      setVaults((prev) => ({ ...prev, [release.id]: map }));
      setFailed((prev) => (prev[release.id] ? { ...prev, [release.id]: false } : prev));
      return map;
    } catch {
      setFailed((prev) => ({ ...prev, [release.id]: true }));
      return null;
    }
  };

  const retryVault = (release: AllRelease) => {
    setFailed((prev) => (prev[release.id] ? { ...prev, [release.id]: false } : prev));
    void ensureVault(release);
  };

  const openLink = async (release: AllRelease, link: AllLink) => {
    if (!release.links.length) return;
    const map = vaults[release.id] ?? (await ensureVault(release));
    const url = map?.[link.id];
    if (!url) return;
    // ED2K / BT 复制而不是打开；原版索引与其它来源仍直接打开（iTellYou 为外链）
    if (link.isP2P) {
      const ok = await copyText(url);
      if (ok) {
        setCopiedId(link.id);
        window.setTimeout(() => {
          setCopiedId((current) => (current === link.id ? null : current));
        }, 1600);
      }
      return;
    }
    openVaultUrl(url);
  };

  const toggleOpen = (id: string) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        const release = groups.flatMap((g) => g.releases).find((r) => r.id === id);
        if (release && release.links.length > 0 && !vaults[id]) void ensureVault(release);
      }
      return next;
    });
  };

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[13.5rem_minmax(0,1fr)]">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <p className="mb-3 text-[0.75rem] font-semibold tracking-[0.14em] text-ink-400">
          {dict.status.filterByProduct.toUpperCase()}
        </p>
        <div className="flex w-full min-w-0 flex-wrap gap-2 pb-2 lg:block lg:space-y-1.5 lg:overflow-visible lg:pb-0">
          <button
            type="button"
            onClick={() => setSelected("README")}
            className={cn(
              "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[0.9375rem] transition-colors lg:w-full",
              selected === "README"
                ? "bg-amethyst-50 font-semibold text-amethyst-700"
                : "text-ink-600 hover:bg-amethyst-50/60",
            )}
          >
            <FileText className="size-4 shrink-0 text-amethyst-500" />
            {dict.status.filterAll}
          </button>
          {groups.map((group) => (
            <button
              key={group.slug}
              type="button"
              onClick={() => setSelected(group.slug)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[0.9375rem] transition-colors lg:w-full",
                selected === group.slug
                  ? "bg-amethyst-50 font-semibold text-amethyst-700"
                  : "text-ink-600 hover:bg-amethyst-50/60",
              )}
            >
              <ProductMark
                slug={group.slug}
                family={group.family}
                className={cn("size-4 shrink-0", selected === group.slug ? "text-amethyst-600" : "text-amethyst-500")}
              />
              <span className="truncate">{group.name}</span>
              <span className="ml-auto hidden text-[0.75rem] font-normal text-ink-400 lg:inline">
                {group.releases.length}
              </span>
            </button>
          ))}
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        {selected === "README" ? (
          <div className="space-y-5 rounded-xl border-[1.5px] border-amethyst-100 bg-white px-5 py-6 sm:px-7">
            <p className="text-[0.9375rem] leading-7 text-ink-600">{dict.status.readme.intro}</p>
            {dict.status.readme.sections.map((section) => (
              <section key={section.title} className="space-y-2.5">
                <h3 className="text-[1rem] font-bold text-amethyst-700">{section.title}</h3>
                <ul className="list-disc space-y-2 pl-5 text-[0.9375rem] leading-7 text-ink-600">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
        {visible.map((group) =>
          group.releases.map((release) => {
            const expanded = open.has(release.id);
            return (
              <article
                key={release.id}
                className={cn(
                  "overflow-hidden rounded-xl border-[1.5px] transition-colors",
                  expanded ? "border-amethyst-200 bg-amethyst-50/35" : "border-amethyst-100 bg-white",
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleOpen(release.id)}
                  aria-expanded={expanded}
                  className="flex w-full items-start gap-3 px-4 py-4 text-left sm:px-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[1.0625rem] font-semibold leading-6 text-ink-900">
                      {release.title}
                    </span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      {release.tags ? (
                        release.tags.map((tag, index) => (
                          <StatusBadge key={`${tag.label}-${index}`} tone={tag.tone} dot={tag.dot}>
                            {tag.label}
                          </StatusBadge>
                        ))
                      ) : (
                        <>
                          <StatusBadge tone="neutral">
                            {dict.release.language} {release.language}
                          </StatusBadge>
                          <StatusBadge tone="info">
                            {dict.release.arch} {release.arch}
                          </StatusBadge>
                          <StatusBadge tone="brand">
                            {dict.release.edition} {editionLabel(locale, release.edition)}
                          </StatusBadge>
                          <StatusBadge tone="neutral">
                            {release.date.slice(0, 7).replace("-", ".")}
                          </StatusBadge>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-[0.8125rem] text-ink-400">
                    <span className="hidden sm:inline">{expanded ? dict.status.collapse : dict.status.expand}</span>
                    <ChevronDown
                      className={cn("size-4 transition-transform duration-200", expanded && "rotate-180")}
                    />
                  </span>
                </button>

                {expanded ? (
                  <div className="border-t border-amethyst-100 px-4 pb-5 pt-4 sm:px-5">
                    <div className="flex flex-wrap gap-2">
                      {release.links.map((link) => {
                        const copied = copiedId === link.id;
                        return (
                          <span key={link.id} className="inline-flex min-w-0 max-w-full items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void openLink(release, link)}
                              title={link.isIndex ? release.filename : link.label ?? undefined}
                              className={cn(
                                "inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[0.8125rem] font-semibold transition-opacity hover:opacity-85",
                                link.status === "active"
                                  ? "border-amethyst-600 bg-amethyst-600 text-white"
                                  : link.status === "unchecked"
                                    ? "border-amber-200 bg-amber-50 text-amber-800"
                                    : "border-rose-200 bg-rose-50 text-rose-700",
                              )}
                            >
                              {link.isP2P ? (
                                copied ? (
                                  <Check className="size-3.5 shrink-0" />
                                ) : (
                                  <Copy className="size-3.5 shrink-0" />
                                )
                              ) : (
                                <Download className="size-3.5 shrink-0" />
                              )}
                              <span className="min-w-0 truncate">
                                {link.isP2P && copied
                                  ? locale === "cn"
                                    ? "已复制链接"
                                    : "Link copied"
                                  : link.isIndex
                                    ? release.filename || link.providerName
                                    : link.label ?? link.providerName}
                                {!link.isIndex && link.linkType === "ed2k"
                                  ? " · ED2K"
                                  : !link.isIndex && link.linkType === "magnet"
                                    ? " · BT 磁力"
                                    : !link.isIndex && link.linkType === "torrent"
                                      ? " · BT 种子"
                                      : ""}
                              </span>
                              {link.signin ? <KeyRound className="size-3 shrink-0 opacity-80" /> : null}
                            </button>
                            {link.homepage ? (
                              <a
                                href={link.homepage}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={link.providerName}
                                title={link.providerName}
                                className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-ink-400 transition-colors hover:bg-amethyst-50 hover:text-amethyst-600"
                              >
                                <ExternalLink className="size-3.5" />
                              </a>
                            ) : null}
                          </span>
                        );
                      })}
                      {release.links.length === 0 ? (
                        <span className="text-[0.8125rem] text-ink-400">
                          {release.kind === "tool" ? dict.status.noToolLinks : dict.status.noLinks}
                        </span>
                      ) : null}
                      {failed[release.id] && release.links.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[0.8125rem] font-medium text-rose-700">
                          <TriangleAlert className="size-3.5 shrink-0" />
                          {locale === "cn" ? "下载地址解密失败，请刷新重试" : "Could not decrypt links. Please refresh."}
                          <button
                            type="button"
                            onClick={() => retryVault(release)}
                            className="font-semibold underline underline-offset-2 hover:text-rose-800"
                          >
                            {locale === "cn" ? "重试" : "Retry"}
                          </button>
                        </span>
                      ) : null}
                    </div>

                    {release.details ? (
                      <dl className="mt-4 grid gap-x-6 gap-y-2 text-[0.875rem] leading-6 sm:grid-cols-2">
                        {release.details.map((item) => (
                          <div key={item.label}>
                            <dt className="inline text-ink-400">{item.label}：</dt>
                            <dd className="inline text-ink-900">{item.value}</dd>
                          </div>
                        ))}
                      </dl>
                    ) : release.kind === "tool" ? null : (
                      <dl className="mt-4 grid gap-x-6 gap-y-2 text-[0.875rem] leading-6 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <dt className="inline text-ink-400">{dict.status.file}：</dt>
                          <dd className="inline break-all text-ink-900">{release.filename}</dd>
                        </div>
                        <div>
                          <dt className="inline text-ink-400">{dict.status.size}：</dt>
                          <dd className="inline text-ink-900">{release.size}</dd>
                        </div>
                        <div>
                          <dt className="inline text-ink-400">{dict.status.date}：</dt>
                          <dd className="inline text-ink-900">{release.date}</dd>
                        </div>
                        <div className="sm:col-span-2">
                          <dt className="inline text-ink-400">{release.shaLabel}：</dt>
                          <dd className="inline break-all font-mono text-[0.8125rem] text-ink-600">
                            {release.sha ?? dict.release.shaMissing}
                          </dd>
                        </div>
                      </dl>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      <Link
                        href={release.href}
                        className="inline-flex items-center gap-1 text-[0.8125rem] font-medium text-amethyst-600 hover:underline"
                      >
                        {locale === "cn" ? "打开详情" : "Open details"}
                        <ExternalLink className="size-3.5" />
                      </Link>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          }),
        )}
      </div>
    </div>
  );
}
