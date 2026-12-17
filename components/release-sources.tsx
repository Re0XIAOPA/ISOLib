"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { t, type Locale } from "@/lib/i18n";
import type { LinkStatus, LinkType } from "@/lib/types";
import { copyText } from "@/lib/utils";
import { loadReleaseVault, openVaultUrl } from "@/lib/vault-client";

export type ReleaseSourceLink = {
  id: string;
  provider: string;
  providerName: string;
  providerKind?: string;
  homepage?: string | null;
  linkType: LinkType;
  status: LinkStatus;
  requiresSignin: boolean;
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

const STATUS_ORDER: LinkStatus[] = ["active", "unchecked", "dead"];
const STATUS_STAT_INDEX: Record<LinkStatus, number> = { active: 0, unchecked: 1, dead: 2 };
const CATEGORY_ORDER: SourceCategory[] = ["official", "mirror", "cloud", "index", "p2p"];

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

  // 所有来源都展示，按「可访问 / 待巡检 / 已失效」分组；没有的分组不显示
  const allLinks = [...directLinks, ...signinLinks];
  const orderedLinks = CATEGORY_ORDER.flatMap((key) =>
    allLinks.filter((link) => categoryOf(link) === key),
  );
  const groups = STATUS_ORDER.map((status) => ({
    status,
    links: orderedLinks.filter((link) => link.status === status),
  })).filter((group) => group.links.length > 0);

  const categoryLabel: Record<SourceCategory, string> = {
    official: locale === "cn" ? "官方" : "Official",
    mirror: dict.flow.mirror,
    cloud: dict.flow.pansite,
    index: locale === "cn" ? "原版索引" : "Index",
    p2p: "ED2K / BT",
  };

  const linkRow = (link: ReleaseSourceLink) => {
    const category = categoryOf(link);
    const isP2P =
      link.linkType === "ed2k" || link.linkType === "magnet" || link.linkType === "torrent";
    const isDead = link.status === "dead";
    const copied = copiedId === link.id;
    const prefix = category === "cloud" ? dict.flow.service : dict.flow.server;
    const buttonLabel =
      filename ||
      (category === "index"
        ? link.providerName
        : locale === "cn"
          ? "前往官方下载页"
          : "Open official download page");

    return (
      <div key={link.id} className={`release-source ${isDead ? "is-dead" : ""}`}>
        <div className="dl-body">
          <div className="dl-center">
            {isDead ? (
              <span className="dl-btn" data-dead="true" title={buttonLabel}>
                <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                <span className="dl-file">{buttonLabel}</span>
                <span className="shrink-0 text-[0.8125rem]">{dict.flow.dead}</span>
              </span>
            ) : (
              <button
                type="button"
                className="dl-btn"
                aria-busy={urls === null && !failed}
                title={buttonLabel}
                onClick={() => void handleAction(link)}
              >
                {isP2P ? (
                  copied ? (
                    <Check className="size-[1.35rem] shrink-0" strokeWidth={3} />
                  ) : (
                    <Copy className="size-[1.35rem] shrink-0" strokeWidth={2.5} />
                  )
                ) : (
                  <Download className="size-[1.35rem] shrink-0" strokeWidth={3} />
                )}
                <span className="dl-file">{buttonLabel}</span>
                {isP2P ? (
                  <span className="shrink-0 text-[0.8125rem] font-semibold">
                    {copied ? dict.release.copied : dict.flow.copyLink}
                  </span>
                ) : null}
              </button>
            )}
          </div>

          <div className="dl-src-row">
            <span className="dl-src">
              <span className="dl-src-prefix">{prefix}：</span>
              <span className="dl-src-host" title={link.providerName}>
                {link.providerName}
              </span>
              {category === "official" ? null : (
                <span className="dl-src-flag">{categoryLabel[category]}</span>
              )}
            </span>
            {link.requiresSignin ? (
              <span className="dl-src-note">· {dict.flow.signin}</span>
            ) : null}
            {link.accessCode ? (
              <span className="dl-src-note">· {dict.flow.accessCode(link.accessCode)}</span>
            ) : null}
            {link.homepage ? (
              <a
                href={link.homepage}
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
      </div>
    );
  };

  return (
    <div className="release-sources">
      {groups.length ? (
        <div className="release-source-groups">
          {groups.map((group) => (
            <section key={group.status} className="release-source-group">
              <p className="source-group-title">
                <span className={`source-status-dot is-${group.status}`} aria-hidden="true" />
                <span>{dict.status.stats[STATUS_STAT_INDEX[group.status]]}</span>
                <span className="source-group-count">{group.links.length}</span>
              </p>
              <div className="release-source-list">{group.links.map(linkRow)}</div>
            </section>
          ))}
        </div>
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