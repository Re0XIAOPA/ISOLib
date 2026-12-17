"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Download, ExternalLink } from "lucide-react";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import type { ToolPublicLink } from "@/lib/types";
import { t, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type ToolLinkKind = NonNullable<ToolPublicLink["kind"]>;

function kindLabel(kind: ToolLinkKind, locale: Locale): string {
  if (locale === "cn") {
    if (kind === "github") return "GitHub";
    if (kind === "archive") return "归档";
    if (kind === "mirror") return "镜像";
    return "官方";
  }
  if (kind === "github") return "GitHub";
  if (kind === "archive") return "Archive";
  if (kind === "mirror") return "Mirror";
  return "Official";
}

function archLabel(arch: string): string {
  const lower = arch.toLowerCase();
  if (lower === "x64" || lower === "amd64") return "x64";
  if (lower === "arm64" || lower === "aarch64") return "ARM64";
  return arch;
}

/**
 * 工具下载区：沿用系统下载阶段的布局——大按钮显示文件名（含扩展名），
 * 下方一行提供来源切换、来源说明和来源官网入口；真实 URL 只在点击时解密。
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
  const [urls, setUrls] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickRef = useRef<HTMLDivElement | null>(null);

  const archs = useMemo(
    () =>
      Array.from(
        new Set(links.map((link) => link.arch).filter((value): value is string => Boolean(value))),
      ),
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

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (event: MouseEvent) => {
      if (pickRef.current && !pickRef.current.contains(event.target as Node)) {
        setPickerOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickerOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [pickerOpen]);

  const visibleLinks = useMemo(
    () => (activeArch ? links.filter((link) => !link.arch || link.arch === activeArch) : links),
    [links, activeArch],
  );
  const activeLink = visibleLinks.find((link) => link.id === selectedId) ?? visibleLinks[0];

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

  const activeKind = (activeLink.kind ?? "official") as ToolLinkKind;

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
                onClick={() => {
                  setArch(value);
                  setSelectedId(null);
                  setPickerOpen(false);
                }}
                className="segment-item"
              >
                {archLabel(value)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {activeLink ? (
        <div className="dl-body">
          <div className="dl-center">
            <button
              type="button"
              className="dl-btn"
              aria-busy={urls === null && !failed}
              title={activeLink.filename}
              onClick={() => void handleDownload(activeLink)}
            >
              <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
              <span className="dl-file">{activeLink.filename}</span>
            </button>
          </div>

          <div className="dl-src-row">
            <div className="dl-src" ref={pickRef}>
              <span className="dl-src-prefix">{locale === "cn" ? "来源：" : "Source："}</span>
              <button
                type="button"
                className="dl-src-pick"
                aria-haspopup="listbox"
                aria-expanded={pickerOpen}
                onClick={() => setPickerOpen((value) => !value)}
              >
                <span className="dl-src-host">{activeLink.name}</span>
                <span className="dl-src-flag">{kindLabel(activeKind, locale)}</span>
                <ChevronDown className={cn("dl-src-caret", pickerOpen && "is-open")} />
              </button>

              {pickerOpen ? (
                <div className="dl-src-panel tool-src-panel" role="listbox">
                  <p className="dl-src-panel-head">
                    {locale === "cn" ? "选择下载来源" : "Choose a download source"} ·{" "}
                    {visibleLinks.length}
                  </p>
                  {visibleLinks.map((link) => {
                    const kind = (link.kind ?? "official") as ToolLinkKind;
                    return (
                      <button
                        key={link.id}
                        type="button"
                        role="option"
                        aria-selected={link.id === activeLink.id}
                        data-active={link.id === activeLink.id}
                        className="dl-src-opt"
                        onClick={() => {
                          setSelectedId(link.id);
                          setPickerOpen(false);
                        }}
                      >
                        <span className="min-w-0 flex-1 truncate text-left">{link.name}</span>
                        {link.size ? <span className="dl-src-opt-ms">{link.size}</span> : null}
                        <span className="dl-src-opt-tag">{kindLabel(kind, locale)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {activeLink.note ? (
              <span className="dl-src-note">· {activeLink.note}</span>
            ) : null}
            {activeLink.homepage ? (
              <a
                href={activeLink.homepage}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-[0.8125rem] font-medium text-amethyst-600 hover:underline"
              >
                {locale === "cn" ? "来源官网" : "Source site"}
                <ExternalLink className="size-3" />
              </a>
            ) : null}
          </div>
        </div>
      ) : null}

      {failed ? (
        <p className="mt-3 text-center text-[0.8125rem] text-rose-600">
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