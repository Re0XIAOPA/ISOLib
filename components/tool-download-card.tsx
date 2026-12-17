"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import type { ToolPublicLink } from "@/lib/types";
import { t, type Locale } from "@/lib/i18n";

type ToolLinkKind = NonNullable<ToolPublicLink["kind"]>;

const GROUP_ORDER: ToolLinkKind[] = ["github", "official", "archive", "mirror"];

function groupLabel(kind: ToolLinkKind, locale: Locale): string {
  if (locale === "cn") {
    if (kind === "github") return "GitHub Releases 直链";
    if (kind === "official") return "官方渠道";
    if (kind === "archive") return "历史归档";
    return "下载站点 / 镜像重定向";
  }
  if (kind === "github") return "GitHub Releases";
  if (kind === "official") return "Official channels";
  if (kind === "archive") return "Archive";
  return "Download mirrors / redirects";
}

function groupNote(kind: ToolLinkKind, hasArchTabs: boolean, locale: Locale): string | null {
  if (kind === "github" && hasArchTabs) {
    return locale === "cn"
      ? "当前版本 GitHub Releases 官方文件"
      : "Official files for this release on GitHub Releases";
  }
  if (kind === "mirror") {
    return locale === "cn"
      ? "经官方下载页重定向，始终指向最新 Runtime 版本"
      : "Redirects through the official download page and always points to the latest Runtime build";
  }
  return null;
}

function archLabel(arch: string): string {
  const lower = arch.toLowerCase();
  if (lower === "x64" || lower === "amd64") return "x64";
  if (lower === "arm64" || lower === "aarch64") return "ARM64";
  return arch;
}

/**
 * 工具下载来源列表：拿到的是脱敏后的链接元数据 + vaultToken，
 * 真实下载 URL 只存在加密的 .dat 分片里，点击时再解密并打开新标签页。
 */
export function ToolDownloadCard({
  locale,
  vaultToken,
  links,
  emptyText,
}: {
  locale: Locale;
  vaultToken: string;
  links: ToolPublicLink[];
  emptyText?: string;
}) {
  const dict = t(locale);
  const [urls, setUrls] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const archs = useMemo(
    () => Array.from(new Set(links.map((link) => link.arch).filter((value): value is string => Boolean(value)))),
    [links],
  );
  const [arch, setArch] = useState<string | null>(() =>
    archs.includes("x64") ? "x64" : archs[0] ?? null,
  );
  const activeArch = arch && archs.includes(arch) ? arch : archs[0] ?? null;
  const hasArchTabs = archs.length > 1;

  useEffect(() => {
    if (!links.length) return;
    let alive = true;
    setUrls(null);
    setFailed(false);
    loadReleaseVault(vaultToken)
      .then((map) => {
        if (alive) setUrls(map);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [vaultToken, links.length, attempt]);

  const visibleLinks = useMemo(
    () => (activeArch ? links.filter((link) => !link.arch || link.arch === activeArch) : links),
    [links, activeArch],
  );

  const groups = useMemo(() => {
    return GROUP_ORDER.map((kind) => ({
      kind,
      links: visibleLinks.filter((link) => (link.kind ?? "official") === kind),
    })).filter((group) => group.links.length);
  }, [visibleLinks]);

  const handleDownload = async (link: ToolPublicLink) => {
    let map = urls;
    if (!map) {
      try {
        map = await loadReleaseVault(vaultToken);
        setUrls(map);
        setFailed(false);
      } catch {
        setFailed(true);
        return;
      }
    }
    const url = map[link.id];
    if (!url) return;
    openVaultUrl(url);
  };

  if (!links.length) {
    return (
      <p className="dl-empty">
        {emptyText ??
          (locale === "cn"
            ? "该工具没有自动抓取的下载直链，请通过官方主页或作者渠道获取。"
            : "No auto-fetched direct download is available for this tool; use the official homepage or the author's channel.")}
      </p>
    );
  }

  return (
    <div className="tool-download">
      {hasArchTabs ? (
        <div className="mb-3 flex justify-center">
          <div className="segment" role="tablist" aria-label={locale === "cn" ? "架构" : "Architecture"}>
            {archs.map((value) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={activeArch === value}
                data-active={activeArch === value}
                onClick={() => setArch(value)}
                className="segment-item"
              >
                {archLabel(value)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {groups.map((group, index) => {
        const note = groupNote(group.kind, hasArchTabs, locale);
        return (
          <div key={group.kind} className={index === 0 ? "" : "mt-5"}>
            <p className="text-[0.8125rem] font-semibold text-amethyst-600">
              {groupLabel(group.kind, locale)} · {group.links.length}
            </p>
            {note ? <p className="tool-group-note">{note}</p> : null}
            <div className="source-list tool-source-list mt-2.5">
              {group.links.map((link) => {
                const kind = link.kind ?? "official";
                const directFile = kind !== "mirror";
                const descParts = [
                  directFile ? link.filename : null,
                  directFile ? link.note ?? null : null,
                ].filter(Boolean) as string[];
                return (
                  <div key={link.id} className="source-card">
                    <div className="source-head">
                      <span className="source-icon" aria-hidden="true">
                        <Download className="size-[1.15rem]" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {link.homepage ? (
                            <a
                              href={link.homepage}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[0.95rem] font-semibold leading-6 text-ink-900 hover:text-amethyst-600 hover:underline"
                            >
                              {link.name}
                              <ExternalLink className="size-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-[0.95rem] font-semibold leading-6 text-ink-900">
                              {link.name}
                            </span>
                          )}
                          {!hasArchTabs && link.arch ? (
                            <span className="rounded bg-amethyst-50 px-1.5 py-px text-[11px] font-medium text-amethyst-700">
                              {archLabel(link.arch)}
                            </span>
                          ) : null}
                          {link.size ? (
                            <span className="text-[12px] text-ink-400">{link.size}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="source-download-btn"
                      title={link.filename}
                      aria-busy={urls === null && !failed}
                      onClick={() => void handleDownload(link)}
                    >
                      <Download className="size-4 shrink-0" strokeWidth={2.2} />
                      <span className="min-w-0">{dict.flow.download}</span>
                    </button>
                    {descParts.length ? <p className="source-desc">{descParts.join(" · ")}</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {failed ? (
        <p className="mt-3 text-[0.8125rem] text-rose-600">
          {locale === "cn"
            ? "下载地址解密失败，请检查网络后重试。"
            : "Could not decrypt download links. Check your connection and try again."}{" "}
          <button
            type="button"
            className="font-semibold underline underline-offset-2"
            onClick={() => setAttempt((value) => value + 1)}
          >
            {locale === "cn" ? "重试" : "Retry"}
          </button>
        </p>
      ) : null}
    </div>
  );
}