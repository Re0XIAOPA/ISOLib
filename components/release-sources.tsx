"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { t, type Locale } from "@/lib/i18n";
import type { LinkStatus, LinkType } from "@/lib/types";
import { copyText } from "@/lib/utils";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";
import { ProviderIcon } from "./provider-icon";

export type ReleaseSourceLink = {
  id: string;
  provider: string;
  providerName: string;
  providerKind?: string;
  homepage?: string | null;
  linkType: LinkType;
  status: LinkStatus;
  requiresSignin: boolean;
  note?: string;
  accessCode: string | null;
};

type SourceCategory = "official" | "mirror" | "cloud" | "index" | "p2p";

function categoryOf(link: ReleaseSourceLink): SourceCategory {
  if (link.linkType === "ed2k" || link.linkType === "magnet" || link.linkType === "torrent") {
    return "p2p";
  }
  if (link.provider === "itellyou" || link.providerKind === "index") return "index";
  if (link.providerKind === "mirror") return "mirror";
  if (link.providerKind === "pansite") return "cloud";
  return "official";
}

export function ReleaseSources({
  locale,
  vaultToken,
  filename,
  directLinks,
  signinLinks,
}: {
  locale: Locale;
  vaultToken: string;
  filename?: string;
  directLinks: ReleaseSourceLink[];
  signinLinks: ReleaseSourceLink[];
}) {
  const dict = t(locale);
  const [urls, setUrls] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 进入页面就先解密到内存，用户点下载时可同步打开，避免被浏览器拦截弹窗
  useEffect(() => {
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
  }, [vaultToken]);

  const handleAction = async (link: ReleaseSourceLink) => {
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
    // ED2K / BT 磁力 / BT 种子：复制链接而不是点击下载 ISO
    if (categoryOf(link) === "p2p") {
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

  /** 不可访问的链接统一由巡检页单独列出，下载区只展示可用来源 */
  const allLinks = [...directLinks, ...signinLinks].filter(
    (link) => link.status !== "dead",
  );
  // 详情页直接把所有可用来源平铺展示，不再按类别分组收起；失效链接留在巡检页单独列出
  const categoryOrder: SourceCategory[] = ["official", "mirror", "cloud", "index", "p2p"];
  const visibleLinks = categoryOrder.flatMap((key) =>
    allLinks.filter((link) => categoryOf(link) === key),
  );

  const linkRow = (link: ReleaseSourceLink) => {
    const category = categoryOf(link);
    const isP2P =
      link.linkType === "ed2k" || link.linkType === "magnet" || link.linkType === "torrent";
    const isIndex = category === "index";
    const copied = copiedId === link.id;
    const descParts = [
      link.accessCode ? dict.flow.accessCode(link.accessCode) : null,
      locale === "cn" && link.note ? link.note : null,
    ].filter(Boolean) as string[];
    return (
      <div key={link.id} className={`source-card ${link.status === "dead" ? "is-dead" : ""}`}>
        <div className="source-head">
          <span className="source-icon" aria-hidden="true">
            {link.requiresSignin || isIndex ? (
              <ProviderIcon provider={link.provider} className="size-[1.15rem]" />
            ) : (
              <Download className="size-[1.15rem]" strokeWidth={2.2} />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {link.homepage ? (
                <a
                  href={link.homepage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[1rem] font-semibold leading-6 text-ink-900 hover:text-amethyst-600 hover:underline"
                >
                  {link.providerName}
                  <ExternalLink className="size-3.5 shrink-0" />
                </a>
              ) : (
                <span className="text-[1rem] font-semibold leading-6 text-ink-900">
                  {link.providerName}
                </span>
              )}
              {isP2P ? (
                <span className="rounded bg-sky-50 px-1.5 py-px text-[11px] font-medium text-sky-700">
                  {link.linkType === "ed2k"
                    ? "ED2K"
                    : link.linkType === "magnet"
                      ? locale === "cn"
                        ? "BT 磁力"
                        : "BT magnet"
                      : "BT"}
                </span>
              ) : null}
              {link.requiresSignin ? (
                <span className="rounded bg-amber-50 px-1.5 py-px text-[11px] font-medium text-amber-700">
                  {dict.flow.signin}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        <button
          type="button"
          className={`source-download-btn ${isIndex ? "is-file" : ""}`}
          aria-busy={urls === null && !failed}
          title={isIndex && filename ? filename : undefined}
          onClick={() => void handleAction(link)}
        >
          {isP2P ? (
            copied ? (
              <Check className="size-4 shrink-0" strokeWidth={2.4} />
            ) : (
              <Copy className="size-4 shrink-0" strokeWidth={2.2} />
            )
          ) : (
            <Download className="size-4 shrink-0" strokeWidth={2.2} />
          )}
          <span className="min-w-0">
            {isP2P
              ? copied
                ? dict.release.copied
                : locale === "cn"
                  ? "复制链接"
                  : "Copy link"
              : isIndex
                ? filename || dict.flow.download
                : dict.flow.download}
          </span>
        </button>
        {descParts.length ? <p className="source-desc">{descParts.join(" · ")}</p> : null}
      </div>
    );
  };

  return (
    <div className="border-t border-amethyst-100 pt-4">
      {visibleLinks.length ? (
        <div className="source-list">{visibleLinks.map(linkRow)}</div>
      ) : (
        <p className="text-[0.9375rem] text-ink-400">
          {locale === "cn" ? "暂未登记下载来源。" : "No download sources recorded yet."}
        </p>
      )}

      {failed ? (
        <p className="mt-3 text-[0.8125rem] text-rose-600">
          {locale === "cn"
            ? "下载地址解密失败，请刷新页面重试。"
            : "Could not decrypt download links. Please refresh and try again."}
        </p>
      ) : null}
    </div>
  );
}